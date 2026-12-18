# API da tela de antecipação

O front do Crédito PJ usa estes endpoints. Não mude o formato das respostas sem combinar com o time do front.

## Listar as notas de uma empresa

`GET /companies/{taxId}/invoices`

```json
{
  "invoices": [
    {
      "accessKey": "41261211222333000181550010000018661147768542",
      "number": "1866",
      "customerName": "Padaria Estrela do Sul",
      "amountCents": 245000,
      "dueDate": "2027-01-25",
      "status": "APPROVED",
      "rejectionReason": null
    }
  ]
}
```

| `status` | O que a tela mostra |
|---|---|
| `RECEIVED`, `SUBMITTED`, `UNDER_REVIEW` | Em análise |
| `APPROVED` | Disponível para antecipar |
| `REJECTED` | Não disponível (com o motivo em `rejectionReason`) |

## Total disponível para antecipar

`GET /companies/{taxId}/anticipation-summary`

```json
{
  "availableAmountCents": 1508000,
  "availableCount": 5
}
```

Responde `404` se a empresa não existir.
