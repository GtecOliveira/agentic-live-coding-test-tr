export type IssuedInvoice = {
  accessKey: string;
  number: string;
  issuer: { taxId: string; name: string };
  customer: { taxId: string; name: string };
  amountCents: number;
  dueDate: string;
  issuedAt: string;
};

export type InvoiceIssuedEvent = {
  eventId: string;
  occurredAt: string;
  invoice: IssuedInvoice;
};
