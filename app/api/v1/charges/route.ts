import { createCharge, findMerchantByKeyHash, serialize } from "@/lib/charges";
import { hashApiKey } from "@/lib/keys";
import { validateInput } from "@/lib/types";

export const dynamic = "force-dynamic";

function unauthorized(message = "Chave API invalida") {
  return Response.json({ error: { code: "unauthorized", message } }, { status: 401 });
}

export async function POST(request: Request) {
  const header = request.headers.get("authorization") || "";
  const raw = header.replace(/^Bearer\s+/i, "").trim();
  if (!raw) return unauthorized("Falta o cabecalho Authorization: Bearer <chave>");

  const merchant = await findMerchantByKeyHash(hashApiKey(raw));
  if (!merchant || !merchant.active) return unauthorized();

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: { code: "invalid_json", message: "Corpo invalido" } }, { status: 400 });
  }

  const parsed = validateInput(body);
  if (!parsed.ok) {
    return Response.json({ error: { code: "invalid_request", message: parsed.error } }, { status: 400 });
  }

  const idempotencyKey = request.headers.get("idempotency-key");

  try {
    const { charge, reused } = await createCharge(merchant, parsed.value, idempotencyKey);
    return Response.json(serialize(charge), { status: reused ? 200 : 201 });
  } catch (err) {
    const message = err instanceof Error ? err.message : "erro inesperado";
    return Response.json({ error: { code: "provider_error", message } }, { status: 502 });
  }
}
