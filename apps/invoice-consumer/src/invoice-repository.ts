import { pool } from '@receivables/db';
import type { IssuedInvoice } from './types';

export async function ensureCompany(taxId: string, name: string) {
  await pool.query('INSERT INTO companies (tax_id, name) VALUES ($1, $2) ON CONFLICT (tax_id) DO NOTHING', [taxId, name]);
}

// upsert deixa o consumo idempotente: se o evento chegar de novo, a nota não duplica
export async function upsertInvoice(invoice: IssuedInvoice): Promise<{ id: string }> {
  const { rows } = await pool.query<{ id: string }>(
    `INSERT INTO invoices (
       access_key, number, issuer_tax_id, customer_tax_id, customer_name, amount_cents, due_date, issued_at, status
     ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, 'RECEIVED')
     ON CONFLICT (access_key) DO UPDATE SET
       customer_name = EXCLUDED.customer_name,
       amount_cents = EXCLUDED.amount_cents,
       due_date = EXCLUDED.due_date,
       updated_at = now()
     RETURNING id`,
    [
      invoice.accessKey,
      invoice.number,
      invoice.issuer.taxId,
      invoice.customer.taxId,
      invoice.customer.name,
      invoice.amountCents,
      invoice.dueDate,
      invoice.issuedAt,
    ],
  );
  return rows[0];
}

export async function markSubmitted(invoiceId: string, submissionId: string) {
  await pool.query(
    `UPDATE invoices
        SET status = 'SUBMITTED', partner_submission_id = $2, updated_at = now()
      WHERE id = $1`,
    [invoiceId, submissionId],
  );
}
