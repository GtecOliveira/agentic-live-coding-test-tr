import { describe, expect, it, vi } from 'vitest';
import { buildApp } from '../src/app';
import { getAnticipationSummary } from '../src/company-repository';

vi.mock('../src/company-repository', () => ({ getAnticipationSummary: vi.fn() }));
vi.mock('../src/invoice-repository', () => ({ listInvoices: vi.fn().mockResolvedValue([]) }));

describe('GET /companies/:taxId/anticipation-summary', () => {
  it('retorna o total disponível para antecipar', async () => {
    vi.mocked(getAnticipationSummary).mockResolvedValue({ availableAmountCents: 1508000, availableCount: 5 });
    const app = buildApp();

    const response = await app.inject({ method: 'GET', url: '/companies/11222333000181/anticipation-summary' });

    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual({ availableAmountCents: 1508000, availableCount: 5 });
  });
});
