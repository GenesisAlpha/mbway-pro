import { applyProviderStatus } from "@/lib/charges";
import { safeEqual } from "@/lib/keys";

export const dynamic = "force-dynamic";

/**
 * Callback da MisticPay (PIX).
 * O formato do payload deve ser confirmado com a MisticPay antes de producao.
 */
export async function POST(request: Request) {
  const expected = process.env.MISTICPAY_WEBHOOK_SECRET || "";
  const received = request.headers.get("x-mbwaypro-secret") || "";
  if (!expected || !safeEqual(received, expected)) {
    return Response.json({ error: "nao autorizado" }, { status: 401 });
  }

  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return Response.json({ error: "corpo invalido" }, { status: 400 });
  }

  const id = String(body.transactionId || body.id || "");
  const status = String(body.status || "").toLowerCase();
  if (!id || !status) return Response.json({ error: "campos em falta" }, { status: 400 });

  await applyProviderStatus(id, status, body);
  return Response.json({ received: true });
}
