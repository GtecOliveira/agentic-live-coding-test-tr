import { submitInvoice } from '@receivables/partner-client';
import { ensureCompany, markSubmitted, upsertInvoice } from './invoice-repository';
import type { InvoiceIssuedEvent } from './types';

export async function handleInvoiceIssued({ invoice }: InvoiceIssuedEvent) {
  await ensureCompany(invoice.issuer.taxId, invoice.issuer.name);
  const saved = await upsertInvoice(invoice);

  const submission = await submitInvoice({
    externalId: invoice.accessKey,
    number: invoice.number,
    issuerTaxId: invoice.issuer.taxId,
    customerTaxId: invoice.customer.taxId,
    customerName: invoice.customer.name,
    amountCents: invoice.amountCents,
    dueDate: invoice.dueDate,
  });

  await markSubmitted(saved.id, submission.id);
}
