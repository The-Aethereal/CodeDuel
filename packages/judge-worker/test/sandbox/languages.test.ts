import type { LanguageId } from '@codeduel/shared';
import { describe, expect, it } from 'vitest';
import { CompileError } from '../../src/judge/judge';
import { setup, stderr, stdout } from './helpers';

const { run, runAll, prepare } = setup();

const SUM: Record<LanguageId, string> = {
  cpp: `#include <bits/stdc++.h>
int main() { long long a, b; std::cin >> a >> b; std::cout << "sum " << a + b << std::endl; }`,
  python: `a, b = map(int, input().split())
print("sum", a + b)`,
  java: `import java.util.*;
public class Main {
  record Pair(long a, long b) { long sum() { return a + b; } }
  public static void main(String[] args) {
    Scanner in = new Scanner(System.in);
    System.out.println("sum " + new Pair(in.nextLong(), in.nextLong()).sum());
  }
}`,
  javascript: `const [a, b] = require('fs').readFileSync(0, 'utf8').split(' ').map(Number);
console.log('sum', a + b);`,
  typescript: `import { readFileSync } from 'node:fs';
enum Word { Sum = 'sum' }
const [a, b]: number[] = readFileSync(0, 'utf8').split(' ').map(Number);
console.log(Word.Sum, a! + b!);`,
  go: `package main
import "fmt"
func main() { var a, b int64; fmt.Scan(&a, &b); fmt.Println("sum", a+b) }`,
  rust: `use std::io::*;
fn main() {
    let mut s = String::new();
    stdin().read_to_string(&mut s).unwrap();
    let sum: i64 = s.split_whitespace().map(|x| x.parse::<i64>().unwrap()).sum();
    println!("sum {}", sum);
}`,
};

/** A broken program and the part of the diagnosis its author needs to see. */
const BROKEN: Record<LanguageId, [source: string, message: RegExp]> = {
  cpp: ['int main() { return undeclared; }', /main\.cpp:1:.*error: ‘undeclared’ was not declared/],
  python: ['def broken(:\n  pass', /main\.py", line 1[\s\S]*SyntaxError/],
  java: ['public class Main { void f() { int x = "text"; } }', /Main\.java:1: error: incompatible types/],
  javascript: ['const = 5;', /main\.js:1[\s\S]*SyntaxError/],
  typescript: ['const x: number = ;', /const x: number = ;[\s\S]*Expression expected/],
  go: ['package main\nfunc main() { undeclared() }', /main\.go:2:15: undefined: undeclared/],
  rust: ['fn main() { let x: i32 = "text"; }', /mismatched types[\s\S]*main\.rs:1/],
};

describe.each(Object.keys(SUM) as LanguageId[])('%s', (language) => {
  it('reads stdin and prints, for several tests in one container', async () => {
    const runs = await runAll(language, SUM[language], ['2 3\n', '10 -4\n']);
    expect(runs.map((r) => [r.failure, stdout(r), stderr(r)])).toEqual([
      [null, 'sum 5\n', ''],
      [null, 'sum 6\n', ''],
    ]);
    expect(runs[0]!.memoryMb).toBeGreaterThan(0);
  });

  it('reports compile errors with the compiler output', async () => {
    const err = await prepare(language, BROKEN[language][0]).then(
      () => null,
      (e: unknown) => e,
    );
    expect(err).toBeInstanceOf(CompileError);
    expect((err as Error).message).toMatch(BROKEN[language][1]);
  });
});

it.each<[LanguageId, string]>([
  ['cpp', '#include <cstdio>\n#warning noisy\nint main() { int unused; char* s = (char*)"x"; printf("ok\\n"); }'],
  ['rust', 'fn main() { let unused = 1; println!("ok"); }'],
  ['java', 'import java.util.*;\npublic class Main { public static void main(String[] a) { List raw = new ArrayList(); raw.add(1); System.out.println("ok"); } }'],
])('%s warnings are not errors', async (language, source) => {
  expect(stdout(await run(language, source))).toBe('ok\n');
});

it('runs ES modules, and enums and parameter properties in TypeScript', async () => {
  const esm = await run('javascript', 'import { EOL } from "node:os";\nprocess.stdout.write("esm" + EOL);');
  expect(stdout(esm)).toBe('esm\n');
  const ts = await run('typescript', 'class P { constructor(public x: number) {} }\nconsole.log(new P(4).x);');
  expect(stdout(ts)).toBe('4\n');
});
