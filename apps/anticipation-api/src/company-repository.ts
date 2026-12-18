import { pool } from '@receivables/db';

export type AnticipationSummary = {
  availableAmountCents: number;
  availableCount: number;
};

// total mantido pelo webhook, para a tela não precisar somar as notas a cada acesso
export async function getAnticipationSummary(taxId: string): Promise<AnticipationSummary | undefined> {
  const { rows } = await pool.query<AnticipationSummary>(
    `SELECT c.available_amount_cents AS "availableAmountCents",
            (SELECT count(*)::int
               FROM invoices i
              WHERE i.issuer_tax_id = c.tax_id AND i.status = 'APPROVED') AS "availableCount"
       FROM companies c
      WHERE c.tax_id = $1`,
    [taxId],
  );
  return rows[0];
}

export async function addAvailableAmount(taxId: string, amountCents: number) {
  await pool.query(
    'UPDATE companies SET available_amount_cents = available_amount_cents + $2 WHERE tax_id = $1',
    [taxId, amountCents],
  );
}
