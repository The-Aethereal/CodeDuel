import type { Duplex } from 'node:stream';
import type Docker from 'dockerode';
import {
  createFrameParser,
  decodeStatus,
  encodeExec,
  encodeGet,
  encodePut,
  PROTOCOL_VERSION,
  type ExecSpec,
  type ExecStatus,
  type Frame,
} from './protocol';

/** Something about the machinery failed, not the program under test. Worth retrying. */
export class SandboxError extends Error {
  override name = 'SandboxError';
  constructor(
    message: string,
    /** The container itself was killed for lack of memory. */
    readonly outOfMemory = false,
  ) {
    super(message);
  }
}

export interface ExecResult extends ExecStatus {
  stdout: Buffer;
  stderr: Buffer;
}

interface Pending {
  out: Buffer[];
  err: Buffer[];
  resolve: (reply: { last: Frame; out: Buffer; err: Buffer }) => void;
  reject: (err: Error) => void;
  timer: NodeJS.Timeout;
}

const REPLY_GRACE_MS = 10_000;

/**
 * Opens the bidirectional attach stream. `container.attach()` would send its options as a JSON
 * body as well, and Docker occasionally forwards that body into the container's stdin, where it
 * corrupts the first request. An explicitly empty body leaves nothing to forward.
 */
function attach(container: Docker.Container): Promise<Duplex> {
  return new Promise((resolve, reject) => {
    container.modem.dial(
      {
        path: `/containers/${container.id}/attach?`,
        method: 'POST',
        headers: {},
        file: Buffer.alloc(0),
        options: { _query: { stream: true, stdin: true, stdout: true, stderr: true } },
        isStream: true,
        hijack: true,
        statusCodes: { 200: true, 404: 'no such container', 500: 'server error' },
      },
      (err: Error | null, stream: unknown) => (err ? reject(err) : resolve(stream as Duplex)),
    );
  });
}

/**
 * One running container with our runner as PID 1. Requests are strictly sequential. The attach
 * connection is the container's lifeline: when it closes, for whatever reason, the runner reads
 * EOF and exits, and Docker removes the container.
 */
export class Sandbox {
  private pending: Pending | null = null;
  private failure: SandboxError | null = null;
  private closing: Promise<void> | null = null;

  private constructor(
    private readonly container: Docker.Container,
    private readonly stream: Duplex,
    private readonly onClosed: (self: Sandbox) => void,
  ) {
    const parse = createFrameParser((frame) => this.onFrame(frame));
    stream.on('data', (chunk: Buffer) => {
      try {
        parse(chunk);
      } catch (err) {
        this.fail(new SandboxError(`Protocol error: ${(err as Error).message}`));
      }
    });
    stream.on('error', (err) => void this.onDisconnect(err.message));
    stream.on('close', () => void this.onDisconnect('connection closed'));
    stream.on('end', () => void this.onDisconnect('connection ended'));
  }

  /** Attaches before starting, so the runner always has a live stdin. */
  static async start(container: Docker.Container, onClosed: (self: Sandbox) => void): Promise<Sandbox> {
    const stream = await attach(container);
    const sandbox = new Sandbox(container, stream, onClosed);
    try {
      const hello = sandbox.request(null, 20_000);
      hello.catch(() => {}); // start() may fail first
      await container.start();
      const { last } = await hello;
      if (last.type !== 'H' || last.payload.readUInt32LE(0) !== PROTOCOL_VERSION) {
        throw new SandboxError('Sandbox image is out of date. Rebuild with `npm run judge:images`.');
      }
      return sandbox;
    } catch (err) {
      await sandbox.close();
      throw err;
    }
  }

  /** False once the container has ended or its connection has dropped. */
  get usable(): boolean {
    return this.failure === null;
  }

  async put(path: string, data: Buffer, mode = 0o600): Promise<void> {
    this.expect(await this.request(encodePut(path, data, mode), REPLY_GRACE_MS), 'K');
  }

  async get(path: string): Promise<Buffer> {
    const reply = await this.request(encodeGet(path), REPLY_GRACE_MS);
    this.expect(reply, 'K');
    return reply.out;
  }

  async exec(spec: ExecSpec): Promise<ExecResult> {
    // The runner enforces the limits; this timer only covers a runner or daemon that hangs.
    const reply = await this.request(encodeExec(spec), spec.wallMs + REPLY_GRACE_MS);
    this.expect(reply, 'R');
    return { ...decodeStatus(reply.last.payload), stdout: reply.out, stderr: reply.err };
  }

  /** Resolves once the container is dead. Safe to call repeatedly. */
  close(): Promise<void> {
    this.closing ??= (async () => {
      this.fail(new SandboxError('Sandbox closed'));
      this.stream.destroy();
      try {
        await this.container.remove({ force: true });
      } catch (err) {
        // 404: already gone. 409: auto-removal is in progress. Anything else is the reaper's job.
        const status = (err as { statusCode?: number }).statusCode;
        if (status !== 404 && status !== 409) return;
      } finally {
        this.onClosed(this);
      }
    })();
    return this.closing;
  }

  private request(data: Buffer | null, timeoutMs: number): Promise<{ last: Frame; out: Buffer; err: Buffer }> {
    if (this.failure) return Promise.reject(this.failure);
    if (this.pending) return Promise.reject(new SandboxError('Sandbox is busy'));
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        this.fail(new SandboxError(`Sandbox did not answer within ${timeoutMs} ms`));
        void this.close();
      }, timeoutMs);
      this.pending = { out: [], err: [], resolve, reject, timer };
      if (data) this.stream.write(data);
    });
  }

  private expect(reply: { last: Frame }, type: Frame['type']) {
    if (reply.last.type === type) return;
    const detail = reply.last.type === 'E' ? reply.last.payload.toString() : `unexpected ${reply.last.type}`;
    throw new SandboxError(`Runner request failed: ${detail}`);
  }

  private onFrame(frame: Frame) {
    const p = this.pending;
    if (!p) return;
    if (frame.type === 'O') p.out.push(frame.payload);
    else if (frame.type === 'S') p.err.push(frame.payload);
    else {
      this.pending = null;
      clearTimeout(p.timer);
      p.resolve({ last: frame, out: Buffer.concat(p.out), err: Buffer.concat(p.err) });
    }
  }

  private async onDisconnect(reason: string) {
    if (this.failure) return;
    // Best effort: auto-removal races us to the state. Losing only costs a retry of the job.
    const state = await this.container.inspect().then(
      (info) => info.State,
      () => null,
    );
    const code = state ? `, exit code ${state.ExitCode}` : '';
    this.fail(new SandboxError(`Sandbox died: ${reason}${code}`, state?.OOMKilled === true));
    void this.close();
  }

  private fail(err: SandboxError) {
    this.failure ??= err;
    const p = this.pending;
    this.pending = null;
    if (!p) return;
    clearTimeout(p.timer);
    p.reject(this.failure);
  }
}
