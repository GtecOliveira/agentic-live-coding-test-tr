import { pool } from '@receivables/db';
import type { InvoiceStatus } from './types';

export type InvoiceView = {
  accessKey: string;
  number: string;
  customerName: string;
  amountCents: number;
  dueDate: string;
  status: InvoiceStatus;
  rejectionReason: string | null;
};

export async function listInvoices(issuerTaxId: string): Promise<InvoiceView[]> {
  const { rows } = await pool.query<InvoiceView>(
    `SELECT access_key       AS "accessKey",
            number,
            customer_name    AS "customerName",
            amount_cents     AS "amountCents",
            due_date         AS "dueDate",
            status,
            rejection_reason AS "rejectionReason"
       FROM invoices
      WHERE issuer_tax_id = $1
      ORDER BY issued_at DESC`,
    [issuerTaxId],
  );
  return rows;
}

export async function findInvoiceByAccessKey(accessKey: string) {
  const { rows } = await pool.query<{ id: string; issuerTaxId: string; amountCents: number }>(
    `SELECT id, issuer_tax_id AS "issuerTaxId", amount_cents AS "amountCents"
       FROM invoices
      WHERE access_key = $1`,
    [accessKey],
  );
  return rows[0];
}

export async function updateInvoiceStatus(
  invoiceId: string,
  status: InvoiceStatus,
  statusUpdatedAt: string,
  rejectionReason: string | null,
) {
  await pool.query(
    `UPDATE invoices
        SET status = $2, status_updated_at = $3, rejection_reason = $4, updated_at = now()
      WHERE id = $1`,
    [invoiceId, status, statusUpdatedAt, rejectionReason],
  );
}
