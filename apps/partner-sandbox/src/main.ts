// Simula o sandbox do parceiro de crédito. Não faz parte do nosso sistema.
import { createHmac, randomBytes } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import Fastify from 'fastify';
import pg from 'pg';

const config = {
  port: Number(process.env.PORT ?? 4010),
  apiKey: process.env.API_KEY ?? 'sandbox_sk_5f2c9a',
  webhookUrl: process.env.WEBHOOK_URL ?? 'http://localhost:3000/webhooks/partner',
  webhookSecret: process.env.WEBHOOK_SECRET ?? 'whsec_sandbox_7d1e4b',
  slowResponseRate: Number(process.env.SLOW_RESPONSE_RATE ?? 0),
  webhookDuplicateRate: Number(process.env.WEBHOOK_DUPLICATE_RATE ?? 0),
  webhookOutOfOrderRate: Number(process.env.WEBHOOK_OUT_OF_ORDER_RATE ?? 0),
};

const ANALYSIS_DELAY_MS = 1_500;
const DECISION_DELAY_MS = 2_000;
const SLOW_RESPONSE_MS = 5_000;
const DELIVERY_ATTEMPTS = 3;
const MIN_DAYS_TO_DUE = 15;
const MAX_AMOUNT_CENTS = 5_000_000;

type SubmissionPayload = {
  externalId: string;
  number: string;
  issuerTaxId: string;
  customerTaxId: string;
  customerName: string;
  amountCents: number;
  dueDate: string;
};

type SubmissionRow = {
  id: string;
  external_id: string;
  payload: SubmissionPayload;
  status: string;
  reason: string | null;
  created_at: Date;
  decided_at: Date | null;
};

type WebhookEvent = {
  id: string;
  type: 'invoice.under_review' | 'invoice.approved' | 'invoice.rejected';
  createdAt: string;
  data: { submissionId: string; externalId: string; reason?: string };
};

const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL });
let unavailableUntil = 0;

await setupDatabase();

const app = Fastify({ logger: true });

app.addHook('onRequest', async (request, reply) => {
  if (request.url.startsWith('/sandbox')) return;
  if (request.headers.authorization !== `Bearer ${config.apiKey}`) {
    return reply.code(401).send({ error: 'unauthorized' });
  }
  if (Date.now() < unavailableUntil) {
    return reply.code(503).send({ error: 'service_unavailable' });
  }
});

app.post<{ Body: SubmissionPayload }>(
  '/v1/submissions',
  {
    schema: {
      body: {
        type: 'object',
        required: ['externalId', 'number', 'issuerTaxId', 'customerTaxId', 'customerName', 'amountCents', 'dueDate'],
        properties: {
          externalId: { type: 'string', minLength: 1 },
          number: { type: 'string', minLength: 1 },
          issuerTaxId: { type: 'string', pattern: '^[0-9]{14}$' },
          customerTaxId: { type: 'string', minLength: 11 },
          customerName: { type: 'string', minLength: 1 },
          amountCents: { type: 'integer', minimum: 1 },
          dueDate: { type: 'string', pattern: '^[0-9]{4}-[0-9]{2}-[0-9]{2}$' },
        },
      },
    },
  },
  async (request, reply) => {
    const idempotencyKey = headerValue(request.headers['idempotency-key']);
    if (idempotencyKey) {
      const existing = await findByIdempotencyKey(idempotencyKey);
      if (existing) return reply.code(200).send(toResource(existing));
    }

    const payload = request.body;
    const { rows } = await pool.query<SubmissionRow>(
      `INSERT INTO submissions (id, external_id, idempotency_key, payload, status)
       VALUES ($1, $2, $3, $4, 'RECEIVED')
       ON CONFLICT (idempotency_key) DO NOTHING
       RETURNING *`,
      [`sub_${randomBytes(8).toString('hex')}`, payload.externalId, idempotencyKey ?? null, payload],
    );

    if (rows.length === 0) {
      return reply.code(200).send(toResource((await findByIdempotencyKey(idempotencyKey!))!));
    }

    const submission = rows[0];
    scheduleProcessing(submission);

    if (Math.random() < config.slowResponseRate) await sleep(SLOW_RESPONSE_MS);
    return reply.code(201).send(toResource(submission));
  },
);

app.get<{ Params: { id: string } }>('/v1/submissions/:id', async (request, reply) => {
  const { rows } = await pool.query<SubmissionRow>('SELECT * FROM submissions WHERE id = $1', [request.params.id]);
  if (rows.length === 0) return reply.code(404).send({ error: 'not_found' });
  return toResource(rows[0]);
});

app.get<{ Querystring: { externalId?: string } }>('/v1/submissions', async (request, reply) => {
  if (!request.query.externalId) return reply.code(400).send({ error: 'externalId_required' });
  const { rows } = await pool.query<SubmissionRow>(
    'SELECT * FROM submissions WHERE external_id = $1 ORDER BY created_at',
    [request.query.externalId],
  );
  return { data: rows.map(toResource) };
});

app.post<{ Body: { seconds?: number } }>('/sandbox/outage', async (request) => {
  const seconds = Number(request.body?.seconds ?? 30);
  unavailableUntil = Date.now() + seconds * 1000;
  return { unavailableUntil: new Date(unavailableUntil).toISOString() };
});

await app.listen({ host: '0.0.0.0', port: config.port });

function scheduleProcessing(submission: SubmissionRow) {
  const underReviewArrivesLate = Math.random() < config.webhookOutOfOrderRate;

  setTimeout(async () => {
    try {
      await updateStatus(submission.id, 'UNDER_REVIEW', null);
      // o motor de análise registra os horários em UTC
      const underReview = buildEvent('invoice.under_review', submission, toUtcIso(new Date()));
      if (!underReviewArrivesLate) await deliver(underReview);

      await sleep(DECISION_DELAY_MS);
      const decision = decide(submission.payload);
      await updateStatus(submission.id, decision.status, decision.reason);
      // o motor de decisão registra os horários no fuso de Brasília
      await deliver(buildEvent(decision.type, submission, toBrasiliaIso(new Date()), decision.reason));

      if (underReviewArrivesLate) await deliver(underReview);
    } catch (error) {
      app.log.error({ err: error, submissionId: submission.id }, 'falha ao processar submissão');
    }
  }, ANALYSIS_DELAY_MS);
}

function decide(payload: SubmissionPayload) {
  const daysToDue = Math.floor((Date.parse(`${payload.dueDate}T00:00:00Z`) - Date.now()) / 86_400_000);
  if (daysToDue < MIN_DAYS_TO_DUE) {
    return { status: 'REJECTED', type: 'invoice.rejected', reason: 'PRAZO_INSUFICIENTE' } as const;
  }
  if (payload.amountCents > MAX_AMOUNT_CENTS) {
    return { status: 'REJECTED', type: 'invoice.rejected', reason: 'VALOR_ACIMA_DO_LIMITE' } as const;
  }
  return { status: 'APPROVED', type: 'invoice.approved', reason: null } as const;
}

function buildEvent(
  type: WebhookEvent['type'],
  submission: SubmissionRow,
  createdAt: string,
  reason?: string | null,
): WebhookEvent {
  return {
    id: `evt_${randomBytes(10).toString('hex')}`,
    type,
    createdAt,
    data: {
      submissionId: submission.id,
      externalId: submission.external_id,
      ...(reason ? { reason } : {}),
    },
  };
}

async function deliver(event: WebhookEvent) {
  if (Math.random() >= config.webhookDuplicateRate) return send(event);
  if (Math.random() < 0.5) {
    await Promise.all([send(event), send(event)]);
    return;
  }
  await send(event);
  await sleep(1_500);
  await send(event);
}

async function send(event: WebhookEvent) {
  const body = JSON.stringify(event);
  let lastError = '';

  for (let attempt = 1; attempt <= DELIVERY_ATTEMPTS; attempt++) {
    const timestamp = Math.floor(Date.now() / 1000);
    const signature = createHmac('sha256', config.webhookSecret).update(`${timestamp}.${body}`).digest('hex');
    try {
      const response = await fetch(config.webhookUrl, {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'x-partner-signature': `t=${timestamp},v1=${signature}` },
        body,
        signal: AbortSignal.timeout(5_000),
      });
      if (response.ok) return recordDelivery(event, 'DELIVERED', attempt, null);
      lastError = `HTTP ${response.status}`;
    } catch (error) {
      lastError = error instanceof Error ? String((error.cause as { code?: string })?.code ?? error.message) : String(error);
    }
    await sleep(1_000);
  }

  await recordDelivery(event, 'FAILED', DELIVERY_ATTEMPTS, lastError);
}

async function recordDelivery(event: WebhookEvent, status: string, attempts: number, lastError: string | null) {
  await pool.query(
    `INSERT INTO webhook_deliveries (event_id, submission_id, event_type, status, attempts, last_error)
     VALUES ($1, $2, $3, $4, $5, $6)`,
    [event.id, event.data.submissionId, event.type, status, attempts, lastError],
  );
}

async function updateStatus(id: string, status: string, reason: string | null) {
  const decided = status === 'APPROVED' || status === 'REJECTED';
  await pool.query(
    `UPDATE submissions SET status = $2, reason = $3, decided_at = CASE WHEN $4 THEN now() END WHERE id = $1`,
    [id, status, reason, decided],
  );
}

async function findByIdempotencyKey(key: string) {
  const { rows } = await pool.query<SubmissionRow>('SELECT * FROM submissions WHERE idempotency_key = $1', [key]);
  return rows[0];
}

function toResource(row: SubmissionRow) {
  return {
    id: row.id,
    externalId: row.external_id,
    status: row.status,
    reason: row.reason,
    createdAt: row.created_at.toISOString(),
    decidedAt: row.decided_at ? row.decided_at.toISOString() : null,
  };
}

async function setupDatabase() {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS submissions (
      id text PRIMARY KEY,
      external_id text NOT NULL,
      idempotency_key text UNIQUE,
      payload jsonb NOT NULL,
      status text NOT NULL,
      reason text,
      created_at timestamptz NOT NULL DEFAULT now(),
      decided_at timestamptz
    );
    CREATE TABLE IF NOT EXISTS webhook_deliveries (
      id bigserial PRIMARY KEY,
      event_id text NOT NULL,
      submission_id text NOT NULL,
      event_type text NOT NULL,
      status text NOT NULL,
      attempts int NOT NULL,
      last_error text,
      created_at timestamptz NOT NULL DEFAULT now()
    );
  `);

  const { rows } = await pool.query<{ total: number }>('SELECT count(*)::int AS total FROM submissions');
  if (rows[0].total === 0) {
    await pool.query(await readFile(new URL('../seed.sql', import.meta.url), 'utf8'));
  }
}

function headerValue(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

function toUtcIso(date: Date) {
  return `${date.toISOString().slice(0, 19)}Z`;
}

function toBrasiliaIso(date: Date) {
  return `${new Date(date.getTime() - 3 * 3_600_000).toISOString().slice(0, 19)}-03:00`;
}

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
