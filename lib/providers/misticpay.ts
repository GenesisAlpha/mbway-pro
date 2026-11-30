import type { ChargeInput, ChargeStatus } from "@/lib/types";
import type { ProviderResult } from "@/lib/providers/stripe";

const BASE = process.env.MISTICPAY_BASE_URL || "https://api.misticpay.com";

/**
 * PIX via MisticPay. Valores em BRL (centavos).
 * ATENCAO: confirmar com a MisticPay o contrato exato antes de producao.
 */
export async function createPixCharge(input: ChargeInput, chargeId: string): Promise<ProviderResult> {
  const id = process.env.MISTICPAY_CLIENT_ID;
  const secret = process.env.MISTICPAY_CLIENT_SECRET;
  if (!id || !secret) throw new Error("MisticPay nao configurada");

  const auth = Buffer.from(`${id}:${secret}`).toString("base64");
  const res = await fetch(`${BASE}/api/transactions/create`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Basic ${auth}`,
    },
    body: JSON.stringify({
      amount: input.amount,
      description: input.description || "Cobranca PIX",
      payerName: input.customer?.name,
      externalId: chargeId,
      callbackUrl: `${process.env.NEXT_PUBLIC_APP_URL}/api/webhooks/misticpay`,
    }),
  });

  const json = (await res.json().catch(() => ({}))) as Record<string, any>;
  if (!res.ok) {
    throw new Error(`MisticPay ${res.status}: ${json?.message || "erro"}`);
  }

  const data = (json.data || json) as Record<string, any>;
  const status: ChargeStatus = data.status === "PAID" ? "paid" : "awaiting_action";

  return {
    provider: "misticpay",
    provider_payment_id: String(data.transactionId || data.id || chargeId),
    status,
    instructions: {
      type: "pix",
      qr_code: data.qrCode || data.qrcode || null,
      copy_paste: data.copyPaste || data.qrCodeText || null,
      expires_at: data.expiresAt || null,
    },
  };
}
