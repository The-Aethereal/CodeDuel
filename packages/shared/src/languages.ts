/**
 * Single source of truth for supported languages. The API validates against it, the judge picks a
 * runner from it and the web app builds its language menu from it, so none of them can disagree.
 */
export const LANGUAGE_IDS = ['cpp', 'python', 'java', 'javascript', 'typescript', 'go', 'rust'] as const;
export type LanguageId = (typeof LANGUAGE_IDS)[number];

export interface LanguageInfo {
  id: LanguageId;
  name: string;
  version: string;
  monaco: string;
  extension: string;
  /** Multiplier on the problem's time limit, compensating for interpreter and VM overhead. */
  timeFactor: number;
  /** Extra memory (MB) granted on top of the problem's limit for the language runtime itself. */
  memoryOverheadMb: number;
  template: string;
}

export const LANGUAGES: Record<LanguageId, LanguageInfo> = {
  cpp: {
    id: 'cpp',
    name: 'C++20',
    version: 'GCC 13',
    monaco: 'cpp',
    extension: 'cpp',
    timeFactor: 1,
    memoryOverheadMb: 0,
    template: `#include <bits/stdc++.h>
using namespace std;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);

    return 0;
}
`,
  },
  python: {
    id: 'python',
    name: 'Python',
    version: 'CPython 3.11',
    monaco: 'python',
    extension: 'py',
    timeFactor: 3,
    memoryOverheadMb: 16,
    template: `import sys

input = sys.stdin.readline


def main():
    pass


main()
`,
  },
  java: {
    id: 'java',
    name: 'Java',
    version: 'Temurin 21',
    monaco: 'java',
    extension: 'java',
    timeFactor: 2,
    memoryOverheadMb: 128,
    template: `import java.io.*;
import java.util.*;

public class Main {
    public static void main(String[] args) throws IOException {
        BufferedReader in = new BufferedReader(new InputStreamReader(System.in));

    }
}
`,
  },
  javascript: {
    id: 'javascript',
    name: 'JavaScript',
    version: 'Node 24',
    monaco: 'javascript',
    extension: 'js',
    timeFactor: 2,
    memoryOverheadMb: 96,
    template: `const lines = require('fs').readFileSync(0, 'utf8').split('\\n');

function main() {

}

main();
`,
  },
  typescript: {
    id: 'typescript',
    name: 'TypeScript',
    version: 'Node 24',
    monaco: 'typescript',
    extension: 'ts',
    timeFactor: 2,
    memoryOverheadMb: 96,
    template: `import { readFileSync } from 'node:fs';

const lines: string[] = readFileSync(0, 'utf8').split('\\n');

function main(): void {

}

main();
`,
  },
  go: {
    id: 'go',
    name: 'Go',
    version: 'Go 1.25',
    monaco: 'go',
    extension: 'go',
    timeFactor: 1.5,
    memoryOverheadMb: 16,
    template: `package main

import (
	"bufio"
	"fmt"
	"os"
)

func main() {
	in := bufio.NewReader(os.Stdin)
	out := bufio.NewWriter(os.Stdout)
	defer out.Flush()

	var n int
	fmt.Fscan(in, &n)
}
`,
  },
  rust: {
    id: 'rust',
    name: 'Rust',
    version: 'Rust stable',
    monaco: 'rust',
    extension: 'rs',
    timeFactor: 1,
    memoryOverheadMb: 0,
    template: `use std::io::{self, Read, Write};

fn main() {
    let mut input = String::new();
    io::stdin().read_to_string(&mut input).unwrap();
    let mut it = input.split_ascii_whitespace();

    let stdout = io::stdout();
    let mut out = stdout.lock();
}
`,
  },
};

export const LANGUAGE_LIST: LanguageInfo[] = LANGUAGE_IDS.map((id) => LANGUAGES[id]);

export function effectiveLimits(
  language: LanguageId,
  problem: { time_limit_ms: number; memory_limit_mb: number },
): { timeMs: number; memoryMb: number } {
  const info = LANGUAGES[language];
  return {
    timeMs: Math.round(problem.time_limit_ms * info.timeFactor),
    memoryMb: problem.memory_limit_mb + info.memoryOverheadMb,
  };
}
