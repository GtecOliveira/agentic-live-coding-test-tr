import { pool } from '@receivables/db';
import type { PartnerWebhookEvent } from './types';

export async function saveWebhookLog(event: PartnerWebhookEvent) {
  await pool.query('INSERT INTO partner_webhook_log (event_id, event_type, payload) VALUES ($1, $2, $3)', [
    event.id,
    event.type,
    event,
  ]);
}
