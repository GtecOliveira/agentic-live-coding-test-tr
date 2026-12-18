CREATE TABLE companies (
  tax_id text PRIMARY KEY,
  name text NOT NULL,
  available_amount_cents bigint NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE invoices (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  access_key text NOT NULL UNIQUE,
  number text NOT NULL,
  issuer_tax_id text NOT NULL REFERENCES companies (tax_id),
  customer_tax_id text NOT NULL,
  customer_name text NOT NULL,
  amount_cents bigint NOT NULL,
  due_date date NOT NULL,
  issued_at timestamptz NOT NULL,
  status text NOT NULL,
  partner_submission_id text,
  rejection_reason text,
  status_updated_at timestamp,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX invoices_issuer_tax_id_idx ON invoices (issuer_tax_id);

CREATE TABLE partner_webhook_log (
  id bigserial PRIMARY KEY,
  event_id text NOT NULL,
  event_type text NOT NULL,
  payload jsonb NOT NULL,
  received_at timestamptz NOT NULL DEFAULT now()
);
