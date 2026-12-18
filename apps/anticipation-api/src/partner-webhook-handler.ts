import { addAvailableAmount } from './company-repository';
import { findInvoiceByAccessKey, updateInvoiceStatus } from './invoice-repository';
import type { InvoiceStatus, PartnerEventType, PartnerWebhookEvent } from './types';
import { saveWebhookLog } from './webhook-log-repository';

const STATUS_BY_EVENT: Record<PartnerEventType, InvoiceStatus> = {
  'invoice.under_review': 'UNDER_REVIEW',
  'invoice.approved': 'APPROVED',
  'invoice.rejected': 'REJECTED',
};

// O parceiro envia cada evento uma única vez, na ordem em que aconteceu.
export async function handlePartnerWebhook(event: PartnerWebhookEvent) {
  await saveWebhookLog(event);

  const status = STATUS_BY_EVENT[event.type];
  if (!status) return;

  const invoice = await findInvoiceByAccessKey(event.data.externalId);
  if (!invoice) {
    console.warn(`webhook para nota desconhecida: ${event.data.externalId}`);
    return;
  }

  await updateInvoiceStatus(invoice.id, status, event.createdAt, event.data.reason ?? null);

  if (status === 'APPROVED') {
    await addAvailableAmount(invoice.issuerTaxId, invoice.amountCents);
  }
}
