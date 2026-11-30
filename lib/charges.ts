import { createHmac } from "node:crypto";
import { db } from "@/lib/db";
import { createStripeCharge } from "@/lib/providers/stripe";
import { createPixCharge } from "@/lib/providers/misticpay";
import type { ChargeInput, ChargeStatus } from "@/lib/types";

export type Merchant = {
  id: string;
  slug: string;
  name: string;
  active: boolean;
  webhook_url: string | null;
  webhook_secret: string | null;
};

type ChargeRow = {
  id: string;
  merchant_id: string;
  amount: number;
  currency: string;
  method: string;
  status: ChargeStatus;
  reference: string | null;
  customer: Record<string, unknown> | null;
  metadata: Record<string, unknown> | null;
  instructions: Record<string, unknown> | null;
  provider: string | null;
  provider_payment_id: string | null;
  created_at: string;
};

export function serialize(row: ChargeRow) {
  return {
    id: row.id,
    object: "charge",
    status: row.status,
    method: row.method,
    amount: row.amount,
    currency: row.currency,
    reference: row.reference,
    customer: row.customer,
    instructions: row.instructions,
    created_at: row.created_at,
  };
}

export async function findMerchantBySlug(slug: string): Promise<Merchant | null> {
  const { data } = await db()
    .from("merchants")
    .select("id, slug, name, active, webhook_url, webhook_secret")
    .eq("slug", slug)
    .maybeSingle();
  return (data as Merchant | null) ?? null;
}

export async function findMerchantByKeyHash(hash: string): Promise<Merchant | null> {
  const { data } = await db()
    .from("merchants")
    .select("id, slug, name, active, webhook_url, webhook_secret")
    .eq("api_key_hash", hash)
    .maybeSingle();
  return (data as Merchant | null) ?? null;
}

export async function getCharge(merchantId: string, id: string) {
  const { data } = await db()
    .from("charges")
    .select("*")
    .eq("merchant_id", merchantId)
    .eq("id", id)
    .maybeSingle();
  return (data as ChargeRow | null) ?? null;
}

export async function createCharge(
  merchant: Merchant,
  input: ChargeInput,
  idempotencyKey?: string | null,
): Promise<{ charge: ChargeRow; reused: boolean }> {
  if (idempotencyKey) {
    const { data: existing } = await db()
      .from("charges")
      .select("*")
      .eq("merchant_id", merchant.id)
      .eq("idempotency_key", idempotencyKey)
      .maybeSingle();
    if (existing) return { charge: existing as ChargeRow, reused: true };
  }

  const { data: inserted, error } = await db()
    .from("charges")
    .insert({
      merchant_id: merchant.id,
      amount: input.amount,
      currency: input.currency,
      method: input.method,
      status: "pending",
      reference: input.reference ?? null,
      customer: input.customer ?? {},
      metadata: input.metadata ?? {},
      idempotency_key: idempotencyKey ?? null,
    })
    .select("*")
    .single();

  if (error || !inserted) {
    throw new Error(`Nao foi possivel criar a cobranca: ${error?.message || "erro"}`);
  }

  const row = inserted as ChargeRow;
  const returnBase = `${(process.env.NEXT_PUBLIC_APP_URL || "").replace(/\/$/, "")}/pay/${merchant.slug}/${row.amount}`;

  try {
    const result =
      input.method === "pix"
        ? await createPixCharge(input, row.id)
        : await createStripeCharge(input, row.id, returnBase);

    const { data: updated } = await db()
      .from("charges")
      .update({
        status: result.status,
        provider: result.provider,
        provider_payment_id: result.provider_payment_id,
        instructions: result.instructions,
        updated_at: new Date().toISOString(),
      })
      .eq("id", row.id)
      .select("*")
      .single();

    await recordEvent(row.id, `cobranca.${result.status}`, {
      provider: result.provider,
      instructions: result.instructions,
    });

    return { charge: (updated as ChargeRow) ?? row, reused: false };
  } catch (err) {
    const message = err instanceof Error ? err.message : "erro no gateway";
    await db()
      .from("charges")
      .update({ status: "failed", error: message, updated_at: new Date().toISOString() })
      .eq("id", row.id);
    await recordEvent(row.id, "cobranca.failed", { error: message });
    throw new Error(message);
  }
}

const STATUS_FROM_PROVIDER: Record<string, ChargeStatus> = {
  succeeded: "paid",
  paid: "paid",
  processing: "pending",
  pending: "pending",
  requires_action: "awaiting_action",
  requires_payment_method: "failed",
  canceled: "expired",
  expired: "expired",
  failed: "failed",
  refunded: "refunded",
};

export async function applyProviderStatus(
  providerPaymentId: string,
  rawStatus: string,
  payload: Record<string, unknown> = {},
): Promise<ChargeRow | null> {
  const status = STATUS_FROM_PROVIDER[rawStatus];
  if (!status) return null;

  const { data: updated } = await db()
    .from("charges")
    .update({ status, updated_at: new Date().toISOString() })
    .eq("provider_payment_id", providerPaymentId)
    .select("*")
    .maybeSingle();

  const row = (updated as ChargeRow | null) ?? null;
  if (!row) return null;

  await recordEvent(row.id, `cobranca.${status}`, payload);
  await notifyMerchant(row, status, payload);
  return row;
}

async function recordEvent(chargeId: string, type: string, payload: Record<string, unknown>) {
  await db().from("charge_events").insert({ charge_id: chargeId, type, payload });
}

async function notifyMerchant(row: ChargeRow, status: ChargeStatus, payload: Record<string, unknown>) {
  const { data: merchant } = await db()
    .from("merchants")
    .select("webhook_url, webhook_secret")
    .eq("id", row.merchant_id)
    .maybeSingle();

  const url = (merchant as { webhook_url?: string | null } | null)?.webhook_url;
  if (!url) return;

  const body = JSON.stringify({
    event: `cobranca.${status}`,
    charge: serialize(row),
    payload,
  });

  const secret = (merchant as { webhook_secret?: string | null } | null)?.webhook_secret || "";
  const signature = secret ? createHmac("sha256", secret).update(body).digest("hex") : "";

  try {
    await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-MBWAYPRO-Signature": signature,
      },
      body,
      signal: AbortSignal.timeout(5000),
    });
  } catch {
    // Falha de webhook nao deve reverter o estado financeiro.
  }
}
