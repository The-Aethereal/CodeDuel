import { createLogger, onShutdown } from '@codeduel/server-kit';
import { loadConfig } from './config';
import { startServer } from './server';

const config = loadConfig();
const log = createLogger('api');
try {
  const server = await startServer(config, log);
  onShutdown(log, server.steps);
  log.info({ port: server.port }, 'api listening');
} catch (err) {
  log.fatal({ err }, 'startup failed');
  process.exit(1);
}
