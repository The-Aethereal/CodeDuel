import { LANGUAGES, type LanguageId } from '@codeduel/shared';
import type { ImageName } from '../sandbox/host';

export interface RunLimits {
  timeMs: number;
  /** What the program may use, runtime overhead included. */
  memoryMb: number;
}

/** Everything the judge knows about a language. Paths are relative to the work directory. */
export interface LanguageRunner {
  source: string;
  compile: {
    image: ImageName;
    argv: string[];
    /** The one file carried over to the run container. */
    artifact: string;
  };
  run: {
    image: ImageName;
    argv: (limits: RunLimits) => string[];
    env?: (limits: RunLimits) => Record<string, string>;
  };
  /** How a runtime that enforces its own heap limit reports hitting it. */
  outOfMemory?: RegExp;
}

const NODE = '/usr/local/bin/node';
const JAVA = '/opt/java/bin/java';

/** The problem's own limit: what remains for the heap once the runtime's share is set aside. */
const javaHeapMb = (limits: RunLimits) => Math.max(16, limits.memoryMb - LANGUAGES.java.memoryOverheadMb);

const NODE_RUN: LanguageRunner['run'] = {
  image: 'judge-node',
  argv: (limits) => [
    NODE,
    // V8 burns seconds of CPU collecting garbage just below its cap before it gives up. Baseline
    // memory is 40 MB and more, so with the cap this high a heap in that state is already over the
    // memory limit and gets that verdict, instead of time limit or memory limit by luck.
    `--max-old-space-size=${limits.memoryMb - 32}`,
    // V8 defaults to under 1 MB of stack. The real one follows the memory limit, which is at least
    // 112 MB here, so this leaves headroom before the guard page.
    '--stack-size=65000',
    'main.js',
  ],
};
const NODE_OOM = /JavaScript heap out of memory|Array buffer allocation failed/;

export const RUNNERS: Record<LanguageId, LanguageRunner> = {
  cpp: {
    source: 'main.cpp',
    compile: {
      image: 'judge-cpp',
      // Flags live in the image because its precompiled header has to be built with the same ones.
      argv: ['/usr/local/bin/g++', '@/opt/judge/cpp.flags', 'main.cpp', '-o', 'main'],
      artifact: 'main',
    },
    run: { image: 'judge-native', argv: () => ['/box/main'] },
    outOfMemory: /std::bad_alloc/,
  },
  python: {
    source: 'main.py',
    compile: {
      image: 'judge-python',
      argv: ['/usr/local/bin/python3', '-m', 'py_compile', 'main.py'],
      artifact: 'main.py',
    },
    run: {
      image: 'judge-python',
      argv: () => ['/usr/local/bin/python3', '-B', 'main.py'],
      // Set iteration order would otherwise differ between runs of the same program.
      env: () => ({ PYTHONHASHSEED: '0' }),
    },
    outOfMemory: /^MemoryError/m,
  },
  java: {
    source: 'Main.java',
    compile: {
      image: 'judge-java',
      argv: [
        JAVA,
        '-XX:+UseSerialGC',
        '-XX:TieredStopAtLevel=1',
        '-XX:SharedArchiveFile=/opt/java/judge-compiler.jsa',
        '-Xshare:auto',
        '-XX:-UsePerfData',
        '-Xmx512m',
        '-cp',
        '/opt/java/judge-compiler.jar',
        'CompileToJar',
        'Main.java',
        'main.jar',
      ],
      artifact: 'main.jar',
    },
    run: {
      image: 'judge-java',
      argv: (limits) => [
        JAVA,
        '-XX:+UseSerialGC',
        '-XX:-UsePerfData',
        '-Xshare:auto',
        `-Xmx${javaHeapMb(limits)}m`,
        '-Xss64m',
        '-DONLINE_JUDGE=true',
        '-cp',
        'main.jar',
        'Main',
      ],
    },
    outOfMemory: /java\.lang\.OutOfMemoryError/,
  },
  javascript: {
    source: 'main.js',
    compile: { image: 'judge-node', argv: [NODE, '--check', 'main.js'], artifact: 'main.js' },
    run: NODE_RUN,
    outOfMemory: NODE_OOM,
  },
  typescript: {
    source: 'main.ts',
    compile: {
      image: 'judge-node',
      argv: [NODE, '--disable-warning=ExperimentalWarning', '/opt/judge/strip-types.mjs', 'main.ts', 'main.js'],
      artifact: 'main.js',
    },
    run: NODE_RUN,
    outOfMemory: NODE_OOM,
  },
  go: {
    source: 'main.go',
    compile: {
      image: 'judge-go',
      argv: ['/usr/local/go/bin/go', 'build', '-ldflags=-s -w', '-o', 'main', 'main.go'],
      artifact: 'main',
    },
    run: {
      image: 'judge-native',
      argv: () => ['/box/main'],
      // Makes the collector work harder near the limit instead of overshooting it.
      env: (limits) => ({ GOMEMLIMIT: `${Math.floor(limits.memoryMb * 0.9)}MiB` }),
    },
    outOfMemory: /fatal error: (runtime: )?(out of memory|cannot allocate memory)/,
  },
  rust: {
    source: 'main.rs',
    compile: {
      image: 'judge-rust',
      argv: [
        '/opt/rust/bin/rustc',
        '--edition=2021',
        '-Copt-level=3',
        '-Cstrip=symbols',
        '--cap-lints=allow',
        '--color=never',
        '-o',
        'main',
        'main.rs',
      ],
      artifact: 'main',
    },
    run: { image: 'judge-native', argv: () => ['/box/main'] },
    outOfMemory: /memory allocation of \d+ bytes failed/,
  },
};
