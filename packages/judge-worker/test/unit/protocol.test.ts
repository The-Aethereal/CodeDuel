import { describe, expect, it } from 'vitest';
import {
  createFrameParser,
  decodeStatus,
  encodeExec,
  encodeGet,
  encodePut,
  type ExecSpec,
  type Frame,
} from '../../src/sandbox/protocol';

const spec: ExecSpec = {
  argv: ['/box/main', 'ü'],
  env: { A: '1' },
  stdin: Buffer.from('in'),
  cpuMs: 1,
  wallMs: 2,
  stdoutLimit: 3,
  stderrLimit: 4,
  stackKb: 5,
  fileKb: 6,
  openFiles: 7,
};

/** A runner frame inside a Docker stream frame. */
function docker(stream: number, body: Buffer): Buffer {
  const head = Buffer.alloc(8);
  head[0] = stream;
  head.writeUInt32BE(body.length, 4);
  return Buffer.concat([head, body]);
}
function reply(type: string, payload: Buffer): Buffer {
  const head = Buffer.alloc(5);
  head.write(type);
  head.writeUInt32LE(payload.length, 1);
  return Buffer.concat([head, payload]);
}

describe('requests', () => {
  it('encodes put and get', () => {
    const put = encodePut('a.txt', Buffer.from('xyz'), 0o700);
    expect(put.toString('latin1', 0, 1)).toBe('P');
    expect(put.readUInt32LE(1)).toBe(put.length - 5);
    expect(put.readUInt32LE(5)).toBe(0o700);
    expect(put.readUInt32LE(9)).toBe(5);
    expect(put.subarray(13).toString()).toBe('a.txtxyz');
    expect(encodeGet('main').subarray(5).toString()).toBe('main');
  });

  it('lays an exec request out the way runner.c reads it', () => {
    const buf = encodeExec({ ...spec, keepFiles: true });
    const field = (i: number) => buf.readUInt32LE(5 + i * 4);
    expect([0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map(field)).toEqual([1, 2, 3, 4, 5, 6, 7, 1, 2, 1]);
    const strings = '/box/main\0ü\0A=1\0';
    expect(field(10)).toBe(Buffer.byteLength(strings));
    expect(buf.subarray(5 + 44).toString()).toBe(`${strings}in`);
  });

  it('refuses NUL bytes that would shift the arguments', () => {
    expect(() => encodeExec({ ...spec, argv: ['a\0b'] })).toThrow(/NUL/);
  });
});

describe('replies', () => {
  it('decodes a result', () => {
    const buf = Buffer.alloc(28);
    buf.writeInt32LE(-1, 0);
    buf.writeInt32LE(11, 4);
    [120, 130, 2048, 1 | 4].forEach((v, i) => buf.writeUInt32LE(v, 8 + i * 4));
    expect(decodeStatus(buf)).toEqual({
      exitCode: null,
      signal: 11,
      cpuMs: 120,
      wallMs: 130,
      maxRssKb: 2048,
      cpuLimitHit: true,
      wallLimitHit: false,
      outOfMemory: true,
      outputLimitHit: false,
      spawnErrno: 0,
    });
    expect(() => decodeStatus(Buffer.alloc(3))).toThrow();
  });

  it('reassembles frames however the stream is cut up, and ignores stderr', () => {
    const payload = Buffer.from('some output that spans chunks');
    const first = reply('O', payload);
    const wire = Buffer.concat([
      docker(1, first.subarray(0, 3)),
      docker(2, Buffer.from('noise')),
      docker(1, Buffer.concat([first.subarray(3), reply('K', Buffer.alloc(0))])),
      docker(1, reply('S', Buffer.from('err'))),
    ]);
    for (const size of [1, 2, 7, 13, wire.length]) {
      const frames: Frame[] = [];
      const parse = createFrameParser((f) => frames.push(f));
      for (let i = 0; i < wire.length; i += size) parse(wire.subarray(i, i + size));
      expect(frames.map((f) => [f.type, f.payload.toString()])).toEqual([
        ['O', payload.toString()],
        ['K', ''],
        ['S', 'err'],
      ]);
    }
  });

  it('rejects absurd frame sizes instead of buffering forever', () => {
    const bad = Buffer.from([0x4f, 0xff, 0xff, 0xff, 0xff]);
    expect(() => createFrameParser(() => {})(docker(1, bad))).toThrow(/Runner frame/);
  });
});
