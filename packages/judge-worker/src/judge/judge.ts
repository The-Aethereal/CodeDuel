import type { LanguageId } from '@codeduel/shared';
import { compileDuration } from '../metrics';
import { RUNNERS, type RunLimits } from '../languages/runners';
import type { SandboxHost, SandboxOptions } from '../sandbox/host';
import { SandboxError, type ExecResult, type Sandbox } from '../sandbox/sandbox';
import { ArtifactCache } from './cache';
import { clip } from './text';
import { classify, type ProgramFailure } from './verdict';

/** Compiling takes at most half a minute. The rest of its life a container may spend waiting for a program. */
const COMPILE = { memoryMb: 1536, workDirMb: 256, cpus: 2, pids: 256, lifetimeS: 660, yields: true } as const;
const COMPILE_TIME_MS = 30_000;
const COMPILE_OUTPUT_BYTES = 16 * 1024;
const MAX_ARTIFACT_BYTES = 64 * 1024 * 1024;

const RUN = { workDirMb: 80, cpus: 1, pids: 64 } as const;
/** Room for the artifact, stdin and scratch files, which live in memory but are not the program's. */
const RUN_MEMORY_HEADROOM_MB = 112;
const STDOUT_BYTES = 16 * 1024 * 1024;
const STDERR_BYTES = 64 * 1024;

export interface Source {
  language: LanguageId;
  source: string;
}

export interface Execution {
  /** `null` when the program finished normally. */
  failure: ProgramFailure | null;
  /** CPU time; wall time for a program stopped because it idled. */
  timeMs: number;
  memoryMb: number;
  result: ExecResult;
}

/** The program does not compile. The message is the compiler's, for the author's eyes. */
export class CompileError extends Error {
  override name = 'CompileError';
}

/** A compiled program loaded into its own sandbox, ready to be run any number of times. */
export class Program {
  constructor(
    private readonly sandbox: Sandbox,
    private readonly language: LanguageId,
    private readonly limits: RunLimits,
    private readonly env: Record<string, string>,
  ) {}

  /** Files stay in the work directory across runs; anything the program leaves behind does not. */
  async run(stdin: string | Buffer, args: string[] = [], files: Record<string, string> = {}): Promise<Execution> {
    const { run, outOfMemory } = RUNNERS[this.language];
    for (const [name, content] of Object.entries(files)) await this.sandbox.put(name, Buffer.from(content));
    const result = await this.sandbox.exec({
      argv: [...run.argv(this.limits), ...args],
      env: { ...this.env, ...run.env?.(this.limits) },
      stdin: Buffer.from(stdin),
      cpuMs: this.limits.timeMs,
      wallMs: this.limits.timeMs * 2 + 1000,
      stdoutLimit: STDOUT_BYTES,
      stderrLimit: STDERR_BYTES,
      // As deep as memory allows: recursive solutions are normal in this trade.
      stackKb: this.limits.memoryMb * 1024,
      fileKb: 64 * 1024,
      openFiles: 256,
    });
    return {
      failure: classify(result, this.limits, outOfMemory),
      timeMs: result.wallLimitHit ? result.wallMs : result.cpuMs,
      memoryMb: Math.round((result.maxRssKb / 1024) * 10) / 10,
      result,
    };
  }

  close(): Promise<void> {
    return this.sandbox.close();
  }
}

export class Judge {
  private compiling = 0;
  /** What was compiled last is the best guess for what comes next. */
  private likely = RUNNERS.cpp.compile.image;

  constructor(
    readonly host: SandboxHost,
    private readonly cache: ArtifactCache,
  ) {}

  /** Keeps a compile container ready while there is nothing to compile. In a burst every bit of CPU goes to the work itself. */
  async warmUp(): Promise<void> {
    if (this.compiling === 0) await this.host.prepareSpare({ ...COMPILE, image: this.likely });
  }

  /** Compiles (or finds in the cache) and loads a program. Throws `CompileError`. */
  async prepare(code: Source, limits: RunLimits, lifetimeS = 300): Promise<Program> {
    const { run, compile } = RUNNERS[code.language];
    const options: SandboxOptions = {
      ...RUN,
      image: run.image,
      memoryMb: limits.memoryMb + RUN_MEMORY_HEADROOM_MB,
      lifetimeS,
    };
    // Started while the compiler is still busy, which hides most of the container's start-up time.
    const opening = this.host.open(options);
    try {
      const artifact = await this.compile(code);
      const [sandbox, { env }] = await Promise.all([opening, this.host.image(run.image)]);
      await sandbox.put(compile.artifact, artifact, 0o700);
      return new Program(sandbox, code.language, limits, env);
    } catch (err) {
      void opening.then(
        (s) => s.close(),
        () => {},
      );
      throw err;
    }
  }

  private async compile({ language, source }: Source): Promise<Buffer> {
    const runner = RUNNERS[language];
    const { image, argv, artifact } = runner.compile;
    const { id: imageId, env } = await this.host.image(image);
    const key = ArtifactCache.key({ language, argv, imageId, source });
    const cached = await this.cache.get(key);
    if (cached) return cached;

    const stop = compileDuration.startTimer({ language });
    this.compiling++;
    let sandbox: Sandbox | undefined;
    try {
      sandbox = await this.host.openPrepared({ ...COMPILE, image });
      await sandbox.put(runner.source, Buffer.from(source));
      const r = await sandbox.exec({
        argv,
        env,
        cpuMs: COMPILE_TIME_MS,
        wallMs: COMPILE_TIME_MS,
        stdoutLimit: COMPILE_OUTPUT_BYTES,
        stderrLimit: COMPILE_OUTPUT_BYTES,
        stackKb: 256 * 1024,
        fileKb: 256 * 1024,
        openFiles: 1024,
        keepFiles: true,
      });
      if (r.spawnErrno) throw new SandboxError(`Cannot start the ${language} compiler (errno ${r.spawnErrno})`);
      if (r.outOfMemory) throw new CompileError('The compiler ran out of memory');
      // Compilers give way to the site. One that hardly got to run says nothing about the program: try again.
      if (r.wallLimitHit && r.cpuMs < COMPILE_TIME_MS / 2) throw new SandboxError(`The ${language} compiler was starved of CPU`);
      if (r.cpuLimitHit || r.wallLimitHit) throw new CompileError('Compilation took too long');
      // The exit code alone decides; warnings are not errors.
      if (r.exitCode !== 0) {
        const output = clip(Buffer.concat([r.stderr, r.stdout]), COMPILE_OUTPUT_BYTES).trim();
        throw new CompileError(output || 'Compilation failed');
      }
      const program = await sandbox.get(artifact);
      if (program.length > MAX_ARTIFACT_BYTES) throw new CompileError('The compiled program is larger than 64 MB');
      await this.cache.set(key, program);
      return program;
    } catch (err) {
      if (err instanceof SandboxError && err.outOfMemory) throw new CompileError('The compiler ran out of memory');
      throw err;
    } finally {
      stop();
      void sandbox?.close();
      this.compiling--;
      this.likely = image;
      void this.warmUp();
    }
  }
}
