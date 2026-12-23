import { createServer, type Server } from 'node:http';
import { registry } from '@codeduel/server-kit';

/** Liveness, readiness and metrics. Meant for the orchestrator's network, not for the public. */
export function startHttpServer(port: number, ready: () => Promise<void>): Server {
  const server = createServer((req, res) => {
    const reply = (status: number, body: unknown) => {
      res.writeHead(status, { 'content-type': 'application/json' });
      res.end(JSON.stringify(body));
    };
    switch (req.url?.split('?')[0]) {
      case '/health/live':
        return reply(200, { status: 'ok' });
      case '/health/ready':
        return void ready().then(
          () => reply(200, { status: 'ok' }),
          (err: Error) => reply(503, { status: 'unavailable', reason: err.message }),
        );
      case '/metrics':
        return void registry.metrics().then(
          (text) => {
            res.writeHead(200, { 'content-type': registry.contentType });
            res.end(text);
          },
          () => reply(500, { status: 'error' }),
        );
      default:
        return reply(404, { status: 'not found' });
    }
  });
  return server.listen(port);
}
