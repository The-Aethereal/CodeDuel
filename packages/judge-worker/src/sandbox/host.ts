import type { Logger } from '@codeduel/server-kit';
import Docker from 'dockerode';
import seccompProfile from '../../docker/seccomp.json';
import { activeSandboxes } from '../metrics';
import { Sandbox, SandboxError } from './sandbox';

export const IMAGE_NAMES = [
  'judge-cpp',
  'judge-python',
  'judge-java',
  'judge-node',
  'judge-go',
  'judge-rust',
  'judge-native',
] as const;
export type ImageName = (typeof IMAGE_NAMES)[number];

export interface SandboxOptions {
  image: ImageName;
  /** Hard limit for everything in the container, the tmpfs included. */
  memoryMb: number;
  workDirMb: number;
  cpus: number;
  pids: number;
  /**
   * Gives way to everything else on the host when the CPU is short. For compilers, so that a burst of
   * submissions does not make every page wait. Never for a contestant's program: that has a limit on wall
   * time as well, and would be stopped for being slow when it was only kept waiting.
   */
  yields?: boolean;
  /** The runner exits on its own after this long, even when the worker is stuck. */
  lifetimeS: number;
}

export interface HostOptions {
  workerId: string;
  /** Tells apart installations that share one Docker daemon, so they never reap each other. */
  deployment: string;
  log: Logger;
  imagePrefix?: string;
  imageTag?: string;
  runtime?: string;
  docker?: Docker;
}

interface Image {
  id: string;
  env: Record<string, string>;
}

const LABEL = {
  judge: 'codeduel.judge',
  worker: 'codeduel.worker',
  deployment: 'codeduel.deployment',
  expires: 'codeduel.expires',
};
const UID = 10001;
const MB = 1024 * 1024;
const START_TIMEOUT_MS = 30_000;
/** Docker's default is 1024. On cgroup v2 this comes out as about a third of the weight of other containers. */
const YIELDING_CPU_SHARES = 256;
/** A spare is replaced this long before its runner would end by itself, which leaves a full compile. */
const SPARE_MARGIN_S = 60;
/** A worker that just started may not have sent its first heartbeat yet. */
const ORPHAN_GRACE_S = 60;
const SECCOMP = JSON.stringify(seccompProfile);

/** Creates, tracks and cleans up sandbox containers on one Docker daemon. */
export class SandboxHost {
  private readonly docker: Docker;
  private readonly live = new Set<Sandbox>();
  private readonly images = new Map<ImageName, Promise<Image>>();
  private closed = false;
  /** One started container nobody has used yet. */
  private spare: { options: SandboxOptions; until: number; sandbox: Promise<Sandbox | null> } | null = null;

  constructor(private readonly opts: HostOptions) {
    // Without options dockerode follows DOCKER_HOST (unix, npipe or tcp) and platform defaults.
    this.docker = opts.docker ?? new Docker();
  }

  private ref(name: ImageName) {
    return `${this.opts.imagePrefix ?? 'codeduel'}/${name}:${this.opts.imageTag ?? 'latest'}`;
  }

  /** Id and environment of an image. Looked up once; new images need a worker restart. */
  image(name: ImageName): Promise<Image> {
    let found = this.images.get(name);
    if (!found) {
      found = this.docker
        .getImage(this.ref(name))
        .inspect()
        .then((info) => ({
          id: info.Id,
          env: Object.fromEntries(
            (info.Config.Env ?? []).map((line) => {
              const at = line.indexOf('=');
              return [line.slice(0, at), line.slice(at + 1)];
            }),
          ),
        }));
      this.images.set(name, found);
      found.catch(() => this.images.delete(name));
    }
    return found;
  }

  /** Fails with instructions when the daemon is unreachable or an image has not been built. */
  async verify(): Promise<void> {
    await this.ping();
    const missing: string[] = [];
    await Promise.all(
      IMAGE_NAMES.map((name) =>
        this.image(name).catch((err: { statusCode?: number }) => {
          if (err.statusCode !== 404) throw err;
          missing.push(this.ref(name));
        }),
      ),
    );
    if (missing.length) {
      throw new Error(`Missing sandbox images: ${missing.sort().join(', ')}. Build them with \`npm run judge:images\`.`);
    }
  }

  async ping(): Promise<void> {
    try {
      await this.docker.ping();
    } catch (err) {
      throw new Error(`Cannot reach Docker (${(err as Error).message}). Is it running, and is DOCKER_HOST right?`);
    }
  }

  /**
   * Starts a container for the next caller of `openPrepared` with these options, which hides its start-up
   * time from them. Call it when nothing else needs the CPU, and now and then, because a spare grows old.
   * A usable one stays, whatever it was made for: throwing it away would cost more than it saves.
   */
  async prepareSpare(o: SandboxOptions): Promise<void> {
    if (this.closed) return;
    const old = this.spare;
    if (old && old.until > Date.now() && (await old.sandbox)?.usable) return;
    if (this.spare !== old || this.closed) return; // somebody was faster
    void old?.sandbox.then((s) => s?.close());
    // Whoever would have used one that did not start opens their own.
    this.spare = { options: o, until: Date.now() + (o.lifetimeS - SPARE_MARGIN_S) * 1000, sandbox: this.open(o).catch(() => null) };
    await this.spare.sandbox;
  }

  /** Like `open`, with the spare if it fits. Every container serves one caller and is then gone; only the starting happens earlier. */
  async openPrepared(o: SandboxOptions): Promise<Sandbox> {
    const spare = this.spare;
    if (!spare || spare.until <= Date.now() || JSON.stringify(spare.options) !== JSON.stringify(o)) return this.open(o);
    this.spare = null;
    const sandbox = await spare.sandbox;
    return sandbox?.usable ? sandbox : this.open(o);
  }

  async open(o: SandboxOptions): Promise<Sandbox> {
    if (this.closed) throw new SandboxError('Worker is shutting down');
    const opening = this.create(o);
    let timer: NodeJS.Timeout | undefined;
    const timeout = new Promise<never>((_, reject) => {
      timer = setTimeout(() => reject(new SandboxError('Docker did not start a sandbox in time')), START_TIMEOUT_MS);
    });
    try {
      return await Promise.race([opening, timeout]);
    } catch (err) {
      // If it does come up after all, nobody is waiting for it any more.
      void opening.then(
        (s) => s.close(),
        () => {},
      );
      throw err;
    } finally {
      clearTimeout(timer);
    }
  }

  private async create(o: SandboxOptions): Promise<Sandbox> {
    const memory = o.memoryMb * MB;
    const container = await this.docker.createContainer({
      Image: this.ref(o.image),
      Cmd: [String(o.lifetimeS)],
      User: `${UID}:${UID}`,
      Labels: {
        [LABEL.judge]: '1',
        [LABEL.worker]: this.opts.workerId,
        [LABEL.deployment]: this.opts.deployment,
        [LABEL.expires]: String(Math.ceil(Date.now() / 1000) + o.lifetimeS),
      },
      AttachStdin: true,
      AttachStdout: true,
      AttachStderr: true,
      OpenStdin: true,
      // Closes stdin when our connection drops, which is what makes the runner exit if we crash.
      StdinOnce: true,
      Tty: false,
      NetworkDisabled: true,
      HostConfig: {
        AutoRemove: true,
        NetworkMode: 'none',
        // Also leaves out /dev/shm, the one other place that would be writable.
        IpcMode: 'none',
        ReadonlyRootfs: true,
        // exec is needed: compiled programs run from here.
        Tmpfs: {
          '/box': `rw,exec,nosuid,nodev,size=${o.workDirMb}m,mode=0700,uid=${UID},gid=${UID}`,
          // Docker mounts a world-writable message queue filesystem here by default.
          '/dev/mqueue': 'ro,noexec,nosuid,nodev,size=4k',
        },
        CapDrop: ['ALL'],
        SecurityOpt: ['no-new-privileges:true', `seccomp=${SECCOMP}`],
        PidsLimit: o.pids,
        Memory: memory,
        // Equal to Memory means no swap.
        MemorySwap: memory,
        NanoCpus: Math.round(o.cpus * 1e9),
        ...(o.yields ? { CpuShares: YIELDING_CPU_SHARES } : {}),
        // One rather than zero: see run_child() in runner.c.
        Ulimits: [{ Name: 'core', Soft: 1, Hard: 1 }],
        // The protocol goes through the attached stream; do not also write it to disk.
        LogConfig: { Type: 'none', Config: {} },
        ...(this.opts.runtime ? { Runtime: this.opts.runtime } : {}),
      },
    });
    let sandbox: Sandbox;
    try {
      sandbox = await Sandbox.start(container, (closed) => {
        this.live.delete(closed);
        activeSandboxes.set(this.live.size);
      });
    } catch (err) {
      // A container that never started is not auto-removed.
      await container.remove({ force: true }).catch(() => {});
      throw err;
    }
    this.live.add(sandbox);
    activeSandboxes.set(this.live.size);
    if (this.closed) {
      await sandbox.close();
      throw new SandboxError('Worker is shutting down');
    }
    return sandbox;
  }

  /** Ends all sandboxes, including any this worker lost track of. */
  async closeAll(): Promise<void> {
    this.closed = true;
    await Promise.all([...this.live].map((s) => s.close()));
    await this.removeWhere((c) => c.Labels[LABEL.worker] === this.opts.workerId);
  }

  /**
   * Removes containers that outlived their deadline or whose worker is gone. Normally there are
   * none, because closing the attach connection ends them; this covers daemon restarts and
   * containers that were created but never started.
   */
  async reap(isAlive: (workerId: string) => Promise<boolean>): Promise<number> {
    const now = Date.now() / 1000;
    const verdicts = new Map<string, Promise<boolean>>();
    return this.removeWhere(async (c) => {
      if (now > Number(c.Labels[LABEL.expires] ?? 0) + 30) return true;
      const worker = c.Labels[LABEL.worker] ?? '';
      if (worker === this.opts.workerId || c.Labels[LABEL.deployment] !== this.opts.deployment) return false;
      if (now - c.Created < ORPHAN_GRACE_S) return false;
      if (!verdicts.has(worker)) verdicts.set(worker, isAlive(worker));
      return !(await verdicts.get(worker));
    });
  }

  private async removeWhere(pick: (c: Docker.ContainerInfo) => boolean | Promise<boolean>): Promise<number> {
    const all = await this.docker.listContainers({ all: true, filters: { label: [`${LABEL.judge}=1`] } });
    let removed = 0;
    for (const c of all) {
      if (!(await pick(c))) continue;
      await this.docker
        .getContainer(c.Id)
        .remove({ force: true })
        .then(() => removed++)
        .catch((err: { statusCode?: number }) => {
          if (err.statusCode !== 404 && err.statusCode !== 409) {
            this.opts.log.warn({ err, container: c.Id }, 'could not remove sandbox');
          }
        });
    }
    return removed;
  }
}
