import type { LanguageId } from '@codeduel/shared';
import { describe, expect, it } from 'vitest';
import { describeExit } from '../../src/judge/verdict';
import { setup, stdout } from './helpers';

const { run, runAll } = setup();
const FAST = { time_limit_ms: 500, memory_limit_mb: 128 };

describe('time', () => {
  it.each<[LanguageId, string]>([
    ['cpp', 'int main() { volatile unsigned x = 0; for (;;) x = x + 1; }'],
    ['python', 'while True: pass'],
    ['java', 'public class Main { public static void main(String[] a) { while (true) Thread.onSpinWait(); } }'],
    ['javascript', 'for (;;) {}'],
  ])('%s busy loop', async (language, source) => {
    const r = await run(language, source, '', FAST);
    expect(r.failure).toBe('time_limit_exceeded');
    expect(r.result.cpuLimitHit).toBe(true);
  });

  it('stops a program that only sleeps, by wall clock', async () => {
    const r = await run('cpp', '#include <unistd.h>\nint main() { sleep(60); }', '', FAST);
    expect(r.failure).toBe('time_limit_exceeded');
    expect(r.result.wallLimitHit).toBe(true);
    expect(r.result.cpuMs).toBeLessThan(100);
    expect(r.result.wallMs).toBeLessThan(4000);
  });

  it('charges CPU time burnt in child processes', async () => {
    const r = await run(
      'cpp',
      `#include <unistd.h>
#include <sys/wait.h>
#include <time.h>
int main() { if (!fork()) { while (clock() < 700000) {} _exit(0); } wait(0); }`,
      '',
      FAST,
    );
    expect(r.failure).toBe('time_limit_exceeded');
  });

  it('measures the program, not the container', async () => {
    const r = await run('cpp', 'int main() {}');
    expect(r.failure).toBeNull();
    expect(r.timeMs).toBeLessThan(50);
  });
});

describe('memory', () => {
  it.each<[LanguageId, string]>([
    ['cpp', '#include <bits/stdc++.h>\nint main() { std::vector<char*> v; for (;;) { char* p = new char[1 << 20]; memset(p, 1, 1 << 20); v.push_back(p); } }'],
    ['python', 'x = []\nwhile True: x.append(bytearray(1 << 20))'],
    ['java', 'import java.util.*;\npublic class Main { public static void main(String[] a) { List<byte[]> l = new ArrayList<>(); while (true) l.add(new byte[1 << 20]); } }'],
    ['javascript', 'const a = []; for (;;) a.push(new Array(1e5).fill({}));'],
    ['go', 'package main\nfunc main() { var k [][]byte; for { b := make([]byte, 1<<20); for i := range b { b[i] = 1 }; k = append(k, b) } }'],
  ])('%s', async (language, source) => {
    expect((await run(language, source)).failure).toBe('memory_limit_exceeded');
  });

  it('counts a peak above the limit even when the program then exits cleanly', async () => {
    const r = await run('cpp', '#include <bits/stdc++.h>\nint main() { std::vector<char> v(150 << 20, 1); return v[5] - 1; }');
    expect(r.failure).toBe('memory_limit_exceeded');
    expect(r.memoryMb).toBeGreaterThan(140);
  });

  it('is fine just below the limit, and the next test starts clean', async () => {
    const runs = await runAll(
      'cpp',
      '#include <bits/stdc++.h>\nint main() { int mb; std::cin >> mb; std::vector<char> v((size_t)mb << 20, 1); std::cout << (int)v.back(); }',
      ['200', '100'],
    );
    expect(runs.map((r) => r.failure)).toEqual(['memory_limit_exceeded', null]);
  });
});

describe('crashes', () => {
  it.each<[string, LanguageId, string, string]>([
    ['exit code', 'cpp', 'int main() { return 3; }', 'Exit code 3'],
    ['segfault', 'cpp', 'int main() { volatile int* p = nullptr; *p = 1; }', 'Killed by SIGSEGV'],
    ['abort', 'cpp', '#include <stdexcept>\nint main() { throw std::runtime_error("x"); }', 'Killed by SIGABRT'],
    ['python exception', 'python', 'raise ValueError("boom")', 'Exit code 1'],
    ['java exception', 'java', 'public class Main { public static void main(String[] a) { throw new RuntimeException("boom"); } }', 'Exit code 1'],
    ['node exception', 'javascript', 'throw new Error("boom")', 'Exit code 1'],
    ['go panic', 'go', 'package main\nfunc main() { panic("boom") }', 'Exit code 2'],
    ['rust panic', 'rust', 'fn main() { panic!("boom") }', 'Exit code 101'],
  ])('%s', async (_name, language, source, reason) => {
    const r = await run(language, source);
    expect(r.failure).toBe('runtime_error');
    expect(describeExit(r.result)).toBe(reason);
    // Catches the kernel spending seconds on a core dump.
    expect(r.result.wallMs).toBeLessThan(1500);
  });
});

describe('deep recursion', () => {
  it.each<[LanguageId, string]>([
    ['cpp', '#include <cstdio>\nint f(int n) { volatile int pad[16]; pad[0] = n; return n ? f(n - 1) + (pad[0] == n) : 0; }\nint main() { printf("%d", f(500000)); }'],
    ['python', 'import sys\nsys.setrecursionlimit(10**6)\ndef f(n): return 0 if n == 0 else 1 + f(n - 1)\nprint(f(100000), end="")'],
    ['java', 'public class Main { static int f(int n) { return n == 0 ? 0 : 1 + f(n - 1); } public static void main(String[] a) { System.out.print(f(200000)); } }'],
    ['javascript', 'const f = (n) => (n === 0 ? 0 : 1 + f(n - 1)); process.stdout.write(String(f(200000)));'],
  ])('%s', async (language, source) => {
    const r = await run(language, source);
    expect(r.failure).toBeNull();
    expect(stdout(r)).toMatch(/^\d00000$/);
  });
});

describe('streams', () => {
  it('stops endless output without buffering it all', async () => {
    const r = await run('cpp', '#include <cstdio>\nint main() { for (;;) puts("spam spam spam spam"); }');
    expect(r.failure).toBe('runtime_error');
    expect(describeExit(r.result)).toBe('Output limit exceeded');
    expect(r.result.stdout.length).toBe(16 * 1024 * 1024);
  });

  it('discards excess stderr and still accepts the program', async () => {
    const r = await run('python', 'import sys\nfor _ in range(200000): sys.stderr.write("debug\\n")\nprint("ok")');
    expect(r.failure).toBeNull();
    expect(stdout(r)).toBe('ok\n');
    expect(r.result.stderr.length).toBe(64 * 1024);
  });

  it('does not hang when a large input is never read', async () => {
    const r = await run('cpp', '#include <cstdio>\nint main() { puts("done"); }', 'x'.repeat(4 * 1024 * 1024));
    expect(stdout(r)).toBe('done\n');
  });

  it('passes megabytes in and out unchanged', async () => {
    const input = Array.from({ length: 300_000 }, (_, i) => i).join('\n');
    const r = await run('python', 'import sys\nsys.stdout.write(sys.stdin.read())', input);
    expect(stdout(r)).toBe(input);
  });
});
