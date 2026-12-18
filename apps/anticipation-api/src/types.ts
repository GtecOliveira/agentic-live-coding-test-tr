export type InvoiceStatus = 'RECEIVED' | 'SUBMITTED' | 'UNDER_REVIEW' | 'APPROVED' | 'REJECTED';

export type PartnerEventType = 'invoice.under_review' | 'invoice.approved' | 'invoice.rejected';

export type PartnerWebhookEvent = {
  id: string;
  type: PartnerEventType;
  createdAt: string;
  data: {
    submissionId: string;
    externalId: string;
    reason?: string;
  };
};
