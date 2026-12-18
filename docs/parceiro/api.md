# API do parceiro de crédito (v1)

> Resumo da documentação do portal do parceiro. O ambiente de testes é o `partner-sandbox` (http://localhost:4010).

## Autenticação

Header `Authorization: Bearer <chave>`. Chave do sandbox: `sandbox_sk_5f2c9a`.

## Enviar uma nota para análise

`POST /v1/submissions`

| Header | |
|---|---|
| `Authorization` | obrigatório |
| `Content-Type` | `application/json` |
| `Idempotency-Key` | opcional, recomendado |

```json
{
  "externalId": "41261211222333000181550010000018661147768542",
  "number": "1866",
  "issuerTaxId": "11222333000181",
  "customerTaxId": "12345678000101",
  "customerName": "Padaria Estrela do Sul",
  "amountCents": 245000,
  "dueDate": "2027-01-25"
}
```

| Resposta | Quando |
|---|---|
| `201` | Submissão criada. |
| `200` | A `Idempotency-Key` já foi usada: devolve a submissão original. |
| `400` | Corpo inválido. |
| `401` | Chave inválida. |
| `503` | Serviço indisponível. Tente de novo mais tarde. |

```json
{
  "id": "sub_9f3a6c2d1b7e4a50",
  "externalId": "41261211222333000181550010000018661147768542",
  "status": "RECEIVED",
  "reason": null,
  "createdAt": "2026-12-17T17:03:12.000Z",
  "decidedAt": null
}
```

### Idempotência

Envie uma `Idempotency-Key` única por operação. Se repetir a chamada com a mesma chave em até 24 horas, devolvemos a submissão original, sem criar outra.

Sem a chave, cada chamada cria uma submissão nova, mesmo que o `externalId` seja igual.

## Consultar submissões

- `GET /v1/submissions/{id}`: devolve a submissão, no formato acima.
- `GET /v1/submissions?externalId={externalId}`: devolve `{ "data": [ ... ] }` com todas as submissões daquele `externalId`.

Status: `RECEIVED` → `UNDER_REVIEW` → `APPROVED` ou `REJECTED`.

## Webhooks

A cada mudança de status, enviamos um `POST` para a URL cadastrada. No nosso caso, a URL é `/webhooks/partner` da `anticipation-api`.

```json
{
  "id": "evt_4be0a1c9d2f3e4b5a6c7",
  "type": "invoice.approved",
  "createdAt": "2026-12-17T14:03:16-03:00",
  "data": {
    "submissionId": "sub_9f3a6c2d1b7e4a50",
    "externalId": "41261211222333000181550010000018661147768542"
  }
}
```

| Campo | Descrição |
|---|---|
| `id` | Identificador do evento. |
| `type` | `invoice.under_review`, `invoice.approved` ou `invoice.rejected`. |
| `createdAt` | Quando a mudança de status aconteceu (ISO-8601 com offset). |
| `data.reason` | Só em `invoice.rejected`: `PRAZO_INSUFICIENTE` ou `VALOR_ACIMA_DO_LIMITE`. |

**Entrega:** pelo menos uma vez. O mesmo evento pode chegar mais de uma vez, e os eventos podem chegar fora de ordem. Responda `2xx` rápido. Se a resposta não for `2xx`, tentamos de novo algumas vezes.

### Assinatura

Todo webhook traz o header `X-Partner-Signature: t=<unix em segundos>,v1=<assinatura>`.

- `v1` = HMAC-SHA256 em hexadecimal, com o segredo do webhook, sobre o texto `<t>.<corpo bruto da requisição>`.
- Recuse o webhook se a assinatura não bater ou se `t` tiver mais de 5 minutos.
- Segredo do sandbox: `whsec_sandbox_7d1e4b`.

## Sandbox

O sandbox imita o comportamento de produção. Dá para ajustar pelas variáveis do serviço `partner-sandbox` no `docker-compose.yml`:

| Variável | O que faz |
|---|---|
| `SLOW_RESPONSE_RATE` | Fração das submissões em que a resposta demora 5 s. A submissão é processada normalmente. |
| `WEBHOOK_DUPLICATE_RATE` | Fração dos webhooks enviados duas vezes. |
| `WEBHOOK_OUT_OF_ORDER_RATE` | Fração das notas em que o `invoice.under_review` chega depois da decisão. |

Para simular indisponibilidade: `POST /sandbox/outage` com `{"seconds": 30}` deixa a API respondendo `503` por 30 segundos.

Regra de decisão do sandbox: aprova se o vencimento estiver a 15 dias ou mais e o valor for de até R$ 50.000,00.
