import Fastify from 'fastify';
import { companyRoutes } from './routes/companies';
import { partnerWebhookRoutes } from './routes/partner-webhooks';

export function buildApp() {
  const app = Fastify({ logger: process.env.NODE_ENV !== 'test' });

  app.get('/health', async () => ({ status: 'ok' }));
  app.register(companyRoutes);
  app.register(partnerWebhookRoutes);

  return app;
}
