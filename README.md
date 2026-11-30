# MBWAY.PRO

Servico de cobrancas finas para MB WAY, Multibanco, Bizum, cartao e PIX.
Uma API, um link fixo, um checkout e webhooks assinados. V1 corre sem VPS:
Next.js na Vercel + Supabase (Postgres) + Stripe (meios EUR) + MisticPay (PIX).

## Estado

Esqueleto funcional (v0): landing, link fixo, checkout embutido na pagina de pagamento,
`POST /v1/charges`, `GET /v1/charges/:id`, webhooks Stripe e MisticPay, migracao Supabase.
Ainda nao existe painel de merchant, reembolsos nem faturacao.

## Arranque

```bash
npm install
cp .env.example .env.local   # preencher
npm run dev
```

1. Criar projeto Supabase (regiao UE) e correr `supabase/migrations/0001_init.sql`.
2. Criar um merchant com o SQL comentado no fim da migracao (slug + chave + segredo do webhook).
3. Preencher `STRIPE_SECRET_KEY` com uma conta com MB WAY, Multibanco, Bizum e cartao ativos em EUR.
4. `stripe listen --forward-to localhost:3000/api/webhooks/stripe` para testar localmente.

## Endpoints

| Metodo | Rota | Uso |
| --- | --- | --- |
| POST | `/api/v1/charges` | criar cobranca autenticada por chave |
| GET | `/api/v1/charges/:id` | consultar estado |
| POST | `/api/public/charges` | link fixo e checkout (por slug) |
| GET | `/api/public/charges/:id?slug=` | polling do estado |
| POST | `/api/webhooks/stripe` | eventos Stripe assinados |
| POST | `/api/webhooks/misticpay` | callback PIX |

Contrato completo em `/docs`.

## Regras que o codigo ja aplica

- Valores em centimos, inteiros; minimo 50.
- Chave API so no servidor, guardada como hash SHA-256.
- Idempotencia por `(merchant_id, Idempotency-Key)`.
- Pago apenas por webhook; nunca por tempo decorrido.
- Multibanco exige email; MB WAY exige telemovel `+3519XXXXXXXX`.
- PIX em BRL, fora do circuito Stripe.

## Pendente antes de producao

- Confirmar com a MisticPay o payload real do callback e o contrato de criacao.
- Confirmar na conta Stripe a ativacao de `mb_way`, `multibanco`, `bizum`.
- Rate limiting no endpoint publico (Vercel Firewall ou Upstash).
- Reembolsos, disputas e extracao de volumes por merchant (`merchant_volume` ja existe).
- Painel de merchant e rotacao de chaves.
