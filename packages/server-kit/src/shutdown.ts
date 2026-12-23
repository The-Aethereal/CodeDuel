import type { Logger } from './logger';

type Step = [name: string, run: () => unknown];

/**
 * Runs the steps in order on SIGTERM/SIGINT, each allowed to fail, with a hard deadline so a hung
 * dependency cannot outlive the orchestrator's own kill timeout.
 */
export function onShutdown(log: Logger, steps: Step[], deadlineMs = 25_000): (reason: string, code?: number) => Promise<void> {
  let started = false;
  const stop = async (reason: string, code = 0) => {
    if (started) return;
    started = true;
    log.info({ reason }, 'shutting down');
    setTimeout(() => {
      log.error('shutdown deadline exceeded, exiting');
      process.exit(1);
    }, deadlineMs).unref();
    for (const [name, run] of steps) {
      try {
        await run();
      } catch (err) {
        log.warn({ err, step: name }, 'shutdown step failed');
      }
    }
    process.exit(code);
  };
  process.on('SIGTERM', () => void stop('SIGTERM'));
  process.on('SIGINT', () => void stop('SIGINT'));
  process.on('unhandledRejection', (err) => {
    log.fatal({ err }, 'unhandled rejection');
    void stop('unhandledRejection', 1);
  });
  process.on('uncaughtException', (err) => {
    log.fatal({ err }, 'uncaught exception');
    void stop('uncaughtException', 1);
  });
  return stop;
}
