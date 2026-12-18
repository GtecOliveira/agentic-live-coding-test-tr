# Evento: nota fiscal emitida

> Mantido pelo time de Gestão de Notas. Dúvidas no canal `#gestao-de-notas`.

Publicamos este evento sempre que uma empresa que contratou a antecipação emite uma nota fiscal no Domínio Empresas.

| Item | Valor |
|---|---|
| Broker | RabbitMQ |
| Exchange | `tax-invoice.events` (tipo `topic`, durável) |
| Routing key | `tax-invoice.issued` |
| Content-Type | `application/json` |
| Entrega | pelo menos uma vez: o mesmo evento (mesmo `eventId`) pode chegar mais de uma vez |

Cada time consumidor cria a própria fila e faz o bind na exchange.

## Payload

```json
{
  "eventId": "6f1d2c1e-5b8a-4f4e-9d3c-2a7b9e0c4d11",
  "occurredAt": "2026-12-17T14:03:11-03:00",
  "invoice": {
    "accessKey": "41261211222333000181550010000018661147768542",
    "number": "1866",
    "issuer": { "taxId": "11222333000181", "name": "Estúdio Lumen Fotografia Ltda" },
    "customer": { "taxId": "12345678000101", "name": "Padaria Estrela do Sul" },
    "amountCents": 245000,
    "dueDate": "2027-01-25",
    "issuedAt": "2026-12-17T14:03:11-03:00"
  }
}
```

| Campo | Descrição |
|---|---|
| `eventId` | Identificador do evento (UUID). |
| `occurredAt` | Quando o evento aconteceu (ISO-8601 com offset). |
| `invoice.accessKey` | Chave de acesso da nota (44 dígitos). Única por nota. |
| `invoice.number` | Número da nota. |
| `invoice.issuer` | Empresa que emitiu a nota (cliente do Domínio Empresas). |
| `invoice.customer` | Tomador: quem vai pagar a nota. |
| `invoice.amountCents` | Valor da nota, em centavos. |
| `invoice.dueDate` | Vencimento (`YYYY-MM-DD`). |
| `invoice.issuedAt` | Data e hora de emissão (ISO-8601 com offset). |
