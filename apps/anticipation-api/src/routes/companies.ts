import type { FastifyInstance } from 'fastify';
import { getAnticipationSummary } from '../company-repository';
import { listInvoices } from '../invoice-repository';

type CompanyParams = { Params: { taxId: string } };

export async function companyRoutes(app: FastifyInstance) {
  app.get<CompanyParams>('/companies/:taxId/invoices', async (request) => {
    const invoices = await listInvoices(request.params.taxId);
    return { invoices };
  });

  app.get<CompanyParams>('/companies/:taxId/anticipation-summary', async (request, reply) => {
    const summary = await getAnticipationSummary(request.params.taxId);
    if (!summary) return reply.code(404).send({ error: 'company_not_found' });
    return summary;
  });
}
