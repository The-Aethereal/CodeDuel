/** Worker side of the framed protocol spoken by docker/runner/runner.c; keep the two in step. */

export const PROTOCOL_VERSION = 1;

export type RequestType = 'P' | 'G' | 'X';
export type ReplyType = 'H' | 'O' | 'S' | 'R' | 'K' | 'E';
export interface Frame {
  type: ReplyType;
  payload: Buffer;
}

const HEADER_BYTES = 5;
/** The runner never sends more than 64 KB per frame, so anything larger means we lost sync. */
const MAX_REPLY_BYTES = 1024 * 1024;

export interface ExecSpec {
  argv: string[];
  env?: Record<string, string>;
  stdin?: Buffer;
  cpuMs: number;
  wallMs: number;
  stdoutLimit: number;
  /** Anything beyond is discarded; unlike stdout it never stops the program. */
  stderrLimit: number;
  stackKb: number;
  fileKb: number;
  openFiles: number;
  /** Leave files the program created in place, to fetch them afterwards. */
  keepFiles?: boolean;
}

export interface ExecStatus {
  /** `null` when the program was ended by a signal. */
  exitCode: number | null;
  signal: number;
  cpuMs: number;
  wallMs: number;
  maxRssKb: number;
  cpuLimitHit: boolean;
  wallLimitHit: boolean;
  outOfMemory: boolean;
  outputLimitHit: boolean;
  /** errno when the program could not be started at all, otherwise 0. */
  spawnErrno: number;
}

function frame(type: RequestType, ...parts: Buffer[]): Buffer {
  const head = Buffer.alloc(HEADER_BYTES);
  head.write(type, 0, 'latin1');
  head.writeUInt32LE(
    parts.reduce((n, p) => n + p.length, 0),
    1,
  );
  return Buffer.concat([head, ...parts]);
}

function u32(...values: number[]): Buffer {
  const buf = Buffer.alloc(values.length * 4);
  values.forEach((v, i) => buf.writeUInt32LE(v, i * 4));
  return buf;
}

export function encodePut(path: string, data: Buffer, mode: number): Buffer {
  const name = Buffer.from(path);
  return frame('P', u32(mode, name.length), name, data);
}

export function encodeGet(path: string): Buffer {
  return frame('G', Buffer.from(path));
}

export function encodeExec(spec: ExecSpec): Buffer {
  const env = Object.entries(spec.env ?? {}).map(([k, v]) => `${k}=${v}`);
  const all = [...spec.argv, ...env];
  if (all.some((s) => s.includes('\0'))) throw new Error('NUL byte in argv or env');
  const strings = Buffer.from(all.map((s) => `${s}\0`).join(''));
  const head = u32(
    spec.cpuMs,
    spec.wallMs,
    spec.stdoutLimit,
    spec.stderrLimit,
    spec.stackKb,
    spec.fileKb,
    spec.openFiles,
    spec.keepFiles ? 1 : 0,
    spec.argv.length,
    env.length,
    strings.length,
  );
  return frame('X', head, strings, spec.stdin ?? Buffer.alloc(0));
}

export function decodeStatus(payload: Buffer): ExecStatus {
  if (payload.length !== 28) throw new Error(`Bad result frame of ${payload.length} bytes`);
  const signal = payload.readInt32LE(4);
  const flags = payload.readUInt32LE(20);
  return {
    exitCode: signal ? null : payload.readInt32LE(0),
    signal,
    cpuMs: payload.readUInt32LE(8),
    wallMs: payload.readUInt32LE(12),
    maxRssKb: payload.readUInt32LE(16),
    cpuLimitHit: (flags & 1) !== 0,
    wallLimitHit: (flags & 2) !== 0,
    outOfMemory: (flags & 4) !== 0,
    outputLimitHit: (flags & 8) !== 0,
    spawnErrno: payload.readInt32LE(24),
  };
}

/** Collects chunks and hands out exact byte counts without re-copying the backlog on every chunk. */
class ByteQueue {
  private chunks: Buffer[] = [];
  length = 0;

  push(chunk: Buffer) {
    this.chunks.push(chunk);
    this.length += chunk.length;
  }

  take(n: number): Buffer {
    const out: Buffer[] = [];
    this.length -= n;
    while (n > 0) {
      const head = this.chunks[0]!;
      if (head.length <= n) {
        out.push(head);
        this.chunks.shift();
        n -= head.length;
      } else {
        out.push(head.subarray(0, n));
        this.chunks[0] = head.subarray(n);
        n = 0;
      }
    }
    return out.length === 1 ? out[0]! : Buffer.concat(out);
  }
}

/** Splits a byte stream into messages of a fixed-size header plus a payload whose length it states. */
class Splitter {
  private queue = new ByteQueue();
  private head: Buffer | null = null;

  constructor(
    private readonly headBytes: number,
    private readonly sizeOf: (head: Buffer) => number,
    private readonly onMessage: (head: Buffer, payload: Buffer) => void,
  ) {}

  push(chunk: Buffer) {
    this.queue.push(chunk);
    for (;;) {
      if (!this.head) {
        if (this.queue.length < this.headBytes) return;
        this.head = this.queue.take(this.headBytes);
      }
      const size = this.sizeOf(this.head);
      if (this.queue.length < size) return;
      const head = this.head;
      this.head = null;
      this.onMessage(head, this.queue.take(size));
    }
  }
}

/** Turns the raw attach stream of a container into runner frames. */
export function createFrameParser(onFrame: (frame: Frame) => void): (chunk: Buffer) => void {
  const frames = new Splitter(
    HEADER_BYTES,
    (head) => {
      const size = head.readUInt32LE(1);
      if (size > MAX_REPLY_BYTES) throw new Error(`Runner frame of ${size} bytes`);
      return size;
    },
    (head, payload) => onFrame({ type: head.toString('latin1', 0, 1) as ReplyType, payload }),
  );
  // Without a TTY, Docker multiplexes stdout and stderr: u8 stream, 3 zero bytes, u32 BE length.
  const docker = new Splitter(
    8,
    (head) => head.readUInt32BE(4),
    (head, payload) => {
      if (head[0] === 1) frames.push(payload);
    },
  );
  return (chunk) => docker.push(chunk);
}
