import client from 'prom-client';

export const registry = new client.Registry();
export { client as prom };

export function initMetrics(service: string): client.Registry {
  registry.setDefaultLabels({ service });
  client.collectDefaultMetrics({ register: registry });
  return registry;
}
