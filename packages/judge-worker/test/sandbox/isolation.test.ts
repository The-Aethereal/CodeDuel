import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { describe, expect, it } from 'vitest';
import { createChecker, ProblemError, type CheckerConfig } from '../../src/judge/checker';
import { SandboxError } from '../../src/sandbox/sandbox';
import { setup, stdout } from './helpers';

const { host, workerId, prepare, run, runAll, judge } = setup();
const docker = async (...args: string[]) => (await promisify(execFile)('docker', args)).stdout.trim();
const mine = () => docker('ps', '-aq', '--filter', `label=codeduel.worker=${workerId}`);

/** Each line of output is one attempt; every one of them has to be refused. */
async function attempts(source: string): Promise<string[]> {
  const r = await run('python', source);
  expect(r.failure).toBeNull();
  return stdout(r).trim().split('\n');
}
const TRY = `
import os
def attempt(name, f):
    try:
        f()
        print("ALLOWED", name)
    except Exception as e:
        print("refused", name)
`;

it('contains a fork bomb and is usable afterwards', async () => {
  const runs = await runAll(
    'cpp',
    `#include <unistd.h>
#include <cstdio>
int main() { int c = getchar(); if (c == 'b') for (;;) fork(); puts("fine"); }`,
    ['b', 'x'],
    { time_limit_ms: 500, memory_limit_mb: 128 },
  );
  expect(runs[0]!.failure).not.toBeNull();
  expect([runs[1]!.failure, stdout(runs[1]!)]).toEqual([null, 'fine\n']);
});

it('leaves no process and no file behind for the next test', async () => {
  const runs = await runAll(
    'python',
    `import os, time
print(sorted(os.listdir('.')), sorted(p for p in os.listdir('/proc') if p.isdigit() and int(p) not in (1, os.getpid())))
open('left.txt', 'w').write('x'); os.makedirs('d/e'); open('d/e/f', 'w').close()
if os.fork() == 0:
    os.setsid()
    if os.fork() == 0:
        time.sleep(30)
    os._exit(0)`,
    ['', ''],
  );
  expect(runs.map(stdout)).toEqual(["['main.py'] []\n", "['main.py'] []\n"]);
});

it('has no network, no namespaces, no tracing and no kernel facilities', async () => {
  const lines = await attempts(`${TRY}
import socket, ctypes
libc = ctypes.CDLL(None, use_errno=True)
def call(n, *args):
    if libc.syscall(n, *args) == -1: raise OSError(ctypes.get_errno())
attempt("inet socket", lambda: socket.socket(socket.AF_INET))
attempt("unix socket", lambda: socket.socket(socket.AF_UNIX))
attempt("netlink socket", lambda: socket.socket(socket.AF_NETLINK, socket.SOCK_RAW))
attempt("resolve", lambda: socket.create_connection(("example.com", 80), 2))
attempt("unshare user ns", lambda: call(272, 0x10000000))
attempt("ptrace runner", lambda: call(101, 16, 1, 0, 0))
attempt("process_vm_readv", lambda: call(310, 1, 0, 0, 0, 0, 0))
attempt("bpf", lambda: call(321, 0, 0, 0))
attempt("io_uring", lambda: call(425, 1, 0))
attempt("userfaultfd", lambda: call(323, 0))
attempt("perf_event_open", lambda: call(298, 0, 0, -1, -1, 0))
attempt("keyctl", lambda: call(250, 0, -1, 0))
attempt("shmget", lambda: call(29, 0, 4096, 0o1600))
attempt("setuid root", lambda: os.setuid(0))
attempt("mknod", lambda: os.mknod("dev", 0o20600, os.makedev(1, 1)))
`);
  expect(lines).toHaveLength(15);
  expect(lines.filter((l) => !l.startsWith('refused'))).toEqual([]);
});

it('cannot write anywhere but the work directory', async () => {
  const lines = await attempts(`
import os
found = []
for root, dirs, files in os.walk('/'):
    if root == '/': dirs[:] = [d for d in dirs if d not in ('proc', 'sys')]
    try:
        p = os.path.join(root, '.probe')
        open(p, 'w').close(); os.remove(p); found.append(root)
    except OSError: pass
print(found)
print(os.getuid(), open('/proc/self/status').read().split('CapEff:')[1].split()[0])
`);
  expect(lines).toEqual(["['/box']", '10001 0000000000000000']);
});

it('cannot kill, stop or look into the runner', async () => {
  const program = await prepare(
    'python',
    `${TRY}
import signal
for s in range(1, 65):
    try: os.kill(1, s)
    except OSError: pass
attempt("fd list", lambda: os.listdir("/proc/1/fd"))
attempt("protocol stdin", lambda: open("/proc/1/fd/0", "rb"))
attempt("protocol stdout", lambda: open("/proc/1/fd/1", "wb"))
attempt("memory", lambda: open("/proc/1/mem", "rb"))
attempt("maps", lambda: open("/proc/1/maps").read())
attempt("environment", lambda: open("/proc/1/environ").read())
attempt("root", lambda: os.listdir("/proc/1/root"))
print(sorted(int(f) for f in os.listdir("/proc/self/fd"))[:3])
`,
  );
  for (let i = 0; i < 2; i++) {
    const lines = stdout(await program.run('')).trim().split('\n');
    expect(lines.filter((l) => l.startsWith('refused'))).toHaveLength(7);
    expect(lines.at(-1)).toBe('[0, 1, 2]');
  }
  await program.close();
});

it('never brings the expected output into the container', async () => {
  const secret = `answer-${workerId}`;
  const checker = await createChecker(judge(), tokens);
  const r = await run(
    'python',
    `import os
hits = []
for root, dirs, files in os.walk('/box'): hits += files
env = [k for k, v in os.environ.items() if 'answer-' in v]
print(hits, env, 'answer-' in open('/proc/self/cmdline').read())`,
    'the input',
  );
  expect(stdout(r)).toBe("['main.py'] [] False\n");
  expect(await checker.accepts('the input', stdout(r), secret)).toBe(false);
});

const tokens: CheckerConfig = {
  checker_type: 'tokens',
  float_tolerance: 1e-6,
  checker_language: null,
  checker_source: null,
};
const custom = (checker_source: string, checker_language: CheckerConfig['checker_language'] = 'python') => ({
  ...tokens,
  checker_type: 'custom' as const,
  checker_language,
  checker_source,
});

describe('checkers', () => {
  it('accepts any valid answer with a custom checker', async () => {
    const checker = await createChecker(
      judge(),
      custom(
        `#include <fstream>
int main(int, char** v) { std::ifstream in(v[1]), out(v[2]), ans(v[3]); int n, a, b, c; in >> n; out >> a >> b; ans >> c; return a + b == n && c == 42 ? 0 : 1; }`,
        'cpp',
      ),
    );
    expect(await checker.accepts('10', '3 7', '42')).toBe(true);
    expect(await checker.accepts('10', '3 8', '42')).toBe(false);
    expect(await checker.accepts('10', '5 5', '42')).toBe(true);
    await checker.close();
  });

  it('blames the problem when its checker is broken', async () => {
    await expect(createChecker(judge(), custom('def'))).rejects.toThrow(ProblemError);
    const crashing = await createChecker(judge(), custom('import sys; sys.exit(7)'));
    await expect(crashing.accepts('', '', '')).rejects.toThrow(/checker failed.*Exit code 7/);
    await crashing.close();
  });
});

describe('cleanup', () => {
  const gone = async (id: string, withinMs: number) => {
    for (const end = Date.now() + withinMs; Date.now() < end; await new Promise((r) => setTimeout(r, 100))) {
      if (!(await docker('ps', '-aq', '--no-trunc')).includes(id)) return true;
    }
    return false;
  };
  /** The program itself is running, and not only the container that waits for it. */
  const started = async (id: string) => {
    for (const end = Date.now() + 20_000; Date.now() < end; await new Promise((r) => setTimeout(r, 50))) {
      if (/python/.test(await docker('top', id, '-o', 'pid,args'))) return;
    }
    throw new Error('the program never started');
  };
  const SLEEP = 'import time\nprint("up", flush=True)\ntime.sleep(60)';

  it('the container ends itself when the worker vanishes, even in the middle of a run', async () => {
    const before = new Set((await mine()).split('\n'));
    const program = await prepare('python', SLEEP, { time_limit_ms: 15_000, memory_limit_mb: 128 });
    const sandbox = (program as unknown as { sandbox: { container: { id: string }; stream: { destroy(): void } } }).sandbox;
    expect(before.has(sandbox.container.id.slice(0, 12))).toBe(false);
    const running = program.run('').catch((err: unknown) => err);
    await started(sandbox.container.id);
    // What a crashed worker looks like from Docker's side: the connection just drops. Our own
    // cleanup must not help, so the container's removal is stubbed out.
    Object.assign(sandbox.container, { remove: async () => {}, inspect: async () => ({ State: {} }) });
    sandbox.stream.destroy();
    expect(await running).toBeInstanceOf(SandboxError);
    expect(await gone(sandbox.container.id, 5000)).toBe(true);
  });

  it('reports a container killed from outside as a sandbox failure, not as a verdict', async () => {
    const program = await prepare('python', SLEEP, { time_limit_ms: 15_000, memory_limit_mb: 128 });
    const { id } = (program as unknown as { sandbox: { container: { id: string } } }).sandbox.container;
    const running = program.run('').catch((err: unknown) => err);
    await started(id);
    await docker('kill', id);
    expect(await running).toBeInstanceOf(SandboxError);
  });

  it('reaps expired containers and leaves live ones alone', async () => {
    const label = (k: string, v: string | number) => ['--label', `codeduel.${k}=${v}`];
    const make = (expires: number, worker: string) =>
      docker('create', ...label('judge', 1), ...label('worker', worker), ...label('deployment', 'sandbox-tests'),
        ...label('expires', expires), 'codeduel/judge-native:latest');
    const now = Math.floor(Date.now() / 1000);
    const [expired, fresh] = await Promise.all([make(now - 120, 'gone'), make(now + 600, 'gone')]);
    try {
      await host.reap(async () => false);
      const left = await docker('ps', '-aq', '--no-trunc');
      expect(left).not.toContain(expired);
      expect(left).toContain(fresh); // inside the grace period for workers without a heartbeat
    } finally {
      await docker('rm', '-f', fresh);
    }
  });
});

// One after the other and on a host of their own, because they count containers.
describe.sequential('containers of one host', () => {
  const { host, workerId } = setup();
  const options = { image: 'judge-native', memoryMb: 64, workDirMb: 8, cpus: 1, pids: 16, lifetimeS: 120 } as const;

  it('let compilers give way on a busy machine, and never a contestant’s program', async () => {
    const weights = [];
    for (const o of [options, { ...options, yields: true }]) {
      const s = await host.open(o);
      weights.push(await docker('inspect', '-f', '{{.HostConfig.CpuShares}}', ...(await running())));
      await s.close();
    }
    expect(weights).toEqual(['0', '256']);
  });

  const running = async () => (await docker('ps', '-q', '--filter', `label=codeduel.worker=${workerId}`)).split('\n').filter(Boolean);
  const mark = async (s: Awaited<ReturnType<typeof host.openPrepared>>, name: string) => s.put('mark', Buffer.from(name));

  it('started ahead serve one caller each, however many ask together', async () => {
    await Promise.all([host.prepareSpare(options), host.prepareSpare(options)]);
    expect(await running()).toHaveLength(1);
    const all = await Promise.all([1, 2, 3, 4].map(() => host.openPrepared(options)));
    expect(new Set(all).size).toBe(4);
    expect(await running()).toHaveLength(4); // the spare is one of them
    for (const [i, s] of all.entries()) {
      await expect(s.get('mark')).rejects.toThrow(); // nothing of anybody else's
      await mark(s, String(i));
    }
    expect(await Promise.all(all.map(async (s) => (await s.get('mark')).toString()))).toEqual(['0', '1', '2', '3']);
    await Promise.all(all.map((s) => s.close()));
  });

  it('started ahead are replaced when they have ended before anyone needed them', async () => {
    await host.prepareSpare(options);
    await docker('kill', (await running())[0]!);
    const next = await host.openPrepared(options); // at once, maybe before the end has been noticed
    const works = await mark(next, 'works').then(() => true, () => false);
    // Losing that race is an error of ours, which retries the job. It must not happen again.
    const again = works ? next : await host.openPrepared(options);
    await mark(again, 'works');
    expect((await again.get('mark')).toString()).toBe('works');
    await Promise.all([next.close(), again.close()]);
  });
});
