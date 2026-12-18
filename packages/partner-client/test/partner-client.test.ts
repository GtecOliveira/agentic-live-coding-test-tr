import { afterEach, describe, expect, it, vi } from 'vitest';
import { submitInvoice } from '../src';

const input = {
  externalId: '41261211222333000181550010000018661147768542',
  number: '1866',
  issuerTaxId: '11222333000181',
  customerTaxId: '12345678000101',
  customerName: 'Padaria Estrela do Sul',
  amountCents: 245000,
  dueDate: '2027-01-25',
};

function created(id: string) {
  return new Response(JSON.stringify({ id, externalId: input.externalId, status: 'RECEIVED' }), { status: 201 });
}

describe('submitInvoice', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('envia a nota para o parceiro', async () => {
    const fetchMock = vi.fn().mockResolvedValue(created('sub_1'));
    vi.stubGlobal('fetch', fetchMock);

    const submission = await submitInvoice(input);

    expect(submission.id).toBe('sub_1');
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('tenta de novo quando o parceiro falha', async () => {
    const fetchMock = vi.fn().mockRejectedValueOnce(new Error('timeout')).mockResolvedValue(created('sub_2'));
    vi.stubGlobal('fetch', fetchMock);

    const submission = await submitInvoice(input);

    expect(submission.id).toBe('sub_2');
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });
});
