import { beforeEach, describe, expect, it, vi } from 'vitest';
import { addAvailableAmount } from '../src/company-repository';
import { findInvoiceByAccessKey, updateInvoiceStatus } from '../src/invoice-repository';
import { handlePartnerWebhook } from '../src/partner-webhook-handler';
import type { PartnerWebhookEvent } from '../src/types';

vi.mock('../src/company-repository', () => ({ addAvailableAmount: vi.fn() }));
vi.mock('../src/webhook-log-repository', () => ({ saveWebhookLog: vi.fn() }));
vi.mock('../src/invoice-repository', () => ({
  findInvoiceByAccessKey: vi.fn(),
  updateInvoiceStatus: vi.fn(),
}));

const accessKey = '41261211222333000181550010000018661147768542';

function webhook(type: PartnerWebhookEvent['type'], reason?: string): PartnerWebhookEvent {
  return {
    id: 'evt_01',
    type,
    createdAt: '2026-12-17T14:03:15Z',
    data: { submissionId: 'sub_1', externalId: accessKey, reason },
  };
}

describe('handlePartnerWebhook', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(findInvoiceByAccessKey).mockResolvedValue({
      id: 'invoice-1',
      issuerTaxId: '11222333000181',
      amountCents: 245000,
    });
  });

  it('aprova a nota e soma no total disponível', async () => {
    await handlePartnerWebhook(webhook('invoice.approved'));

    expect(updateInvoiceStatus).toHaveBeenCalledWith('invoice-1', 'APPROVED', '2026-12-17T14:03:15Z', null);
    expect(addAvailableAmount).toHaveBeenCalledWith('11222333000181', 245000);
  });

  it('reprova a nota sem mexer no total', async () => {
    await handlePartnerWebhook(webhook('invoice.rejected', 'PRAZO_INSUFICIENTE'));

    expect(updateInvoiceStatus).toHaveBeenCalledWith(
      'invoice-1',
      'REJECTED',
      '2026-12-17T14:03:15Z',
      'PRAZO_INSUFICIENTE',
    );
    expect(addAvailableAmount).not.toHaveBeenCalled();
  });
});
