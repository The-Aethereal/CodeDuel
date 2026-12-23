import client from 'prom-client';

export const registry = new client.Registry();
export { client as prom };

/** Any process can end a duel: the API on the clock or a resignation, the judge on a verdict. */
export const duelsFinished = new client.Counter({
  name: 'codeduel_duels_finished_total', help: 'Duels decided by this process, by reason', labelNames: ['reason'], registers: [registry],
});

export function initMetrics(service: string): client.Registry {
  registry.setDefaultLabels({ service });
  client.collectDefaultMetrics({ register: registry });
  return registry;
}
