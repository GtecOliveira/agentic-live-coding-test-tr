import type { FastifyInstance } from 'fastify';
import { handlePartnerWebhook } from '../partner-webhook-handler';
import type { PartnerWebhookEvent } from '../types';

export async function partnerWebhookRoutes(app: FastifyInstance) {
  app.post<{ Body: PartnerWebhookEvent }>('/webhooks/partner', async (request, reply) => {
    await handlePartnerWebhook(request.body);
    return reply.code(200).send({ received: true });
  });
}
