import { beforeEach, describe, expect, it, vi } from 'vitest';
import { submitInvoice } from '@receivables/partner-client';
import { handleInvoiceIssued } from '../src/handle-invoice-issued';
import { ensureCompany, markSubmitted, upsertInvoice } from '../src/invoice-repository';
import type { InvoiceIssuedEvent } from '../src/types';

vi.mock('@receivables/partner-client', () => ({ submitInvoice: vi.fn() }));
vi.mock('../src/invoice-repository', () => ({
  ensureCompany: vi.fn(),
  upsertInvoice: vi.fn(),
  markSubmitted: vi.fn(),
}));

const event: InvoiceIssuedEvent = {
  eventId: '6f1d2c1e-5b8a-4f4e-9d3c-2a7b9e0c4d11',
  occurredAt: '2026-12-17T14:03:11-03:00',
  invoice: {
    accessKey: '41261211222333000181550010000018661147768542',
    number: '1866',
    issuer: { taxId: '11222333000181', name: 'Estúdio Lumen Fotografia Ltda' },
    customer: { taxId: '12345678000101', name: 'Padaria Estrela do Sul' },
    amountCents: 245000,
    dueDate: '2027-01-25',
    issuedAt: '2026-12-17T14:03:11-03:00',
  },
};

describe('handleInvoiceIssued', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('salva a nota e envia para o parceiro', async () => {
    vi.mocked(upsertInvoice).mockResolvedValue({ id: 'invoice-1' });
    vi.mocked(submitInvoice).mockResolvedValue({ id: 'sub_1', externalId: event.invoice.accessKey, status: 'RECEIVED' });

    await handleInvoiceIssued(event);

    expect(ensureCompany).toHaveBeenCalledWith('11222333000181', 'Estúdio Lumen Fotografia Ltda');
    expect(upsertInvoice).toHaveBeenCalledWith(event.invoice);
    expect(submitInvoice).toHaveBeenCalledWith(expect.objectContaining({ externalId: event.invoice.accessKey }));
    expect(markSubmitted).toHaveBeenCalledWith('invoice-1', 'sub_1');
  });
});
