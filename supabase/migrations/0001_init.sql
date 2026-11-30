-- MBWAY.PRO — esquema base (v0)
-- Corre no SQL Editor do Supabase.

create extension if not exists pgcrypto;

create table if not exists merchants (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  name text not null,
  api_key_hash text not null unique,
  api_key_prefix text,
  webhook_url text,
  webhook_secret text,
  active boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists charges (
  id uuid primary key default gen_random_uuid(),
  merchant_id uuid not null references merchants(id) on delete restrict,
  amount integer not null check (amount > 0),
  currency text not null default 'eur',
  method text not null check (method in ('mbway','multibanco','bizum','card','pix')),
  status text not null default 'pending'
    check (status in ('pending','awaiting_action','paid','failed','expired','refunded')),
  reference text,
  idempotency_key text,
  customer jsonb not null default '{}'::jsonb,
  metadata jsonb not null default '{}'::jsonb,
  instructions jsonb,
  provider text,
  provider_payment_id text,
  error text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists charges_merchant_created_idx on charges (merchant_id, created_at desc);
create index if not exists charges_provider_payment_idx on charges (provider, provider_payment_id);
create unique index if not exists charges_idempotency_idx
  on charges (merchant_id, idempotency_key)
  where idempotency_key is not null;

create table if not exists charge_events (
  id bigserial primary key,
  charge_id uuid not null references charges(id) on delete cascade,
  type text not null,
  payload jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists charge_events_charge_idx on charge_events (charge_id, created_at desc);

-- Sem politicas: apenas a service role (servidor) acede.
alter table merchants enable row level security;
alter table charges enable row level security;
alter table charge_events enable row level security;

-- Resumo de volumes por merchant (entrada, pago, pendente).
create or replace view merchant_volume as
select
  merchant_id,
  currency,
  count(*) filter (where status = 'paid') as pagas,
  coalesce(sum(amount) filter (where status = 'paid'), 0) as total_pago,
  coalesce(sum(amount) filter (where status in ('pending','awaiting_action')), 0) as total_pendente
from charges
group by merchant_id, currency;

-- Exemplo: criar merchant com chave propria (troque a chave e o slug).
-- insert into merchants (slug, name, api_key_hash, api_key_prefix, webhook_url, webhook_secret)
-- values (
--   'loja-exemplo',
--   'Loja Exemplo',
--   encode(digest('mbp_troque_esta_chave', 'sha256'), 'hex'),
--   'mbp_troque',
--   'https://exemplo.pt/webhooks/mbwaypro',
--   encode(gen_random_bytes(24), 'hex')
-- );
