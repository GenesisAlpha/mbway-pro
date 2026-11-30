import { createCharge, findMerchantBySlug, serialize } from "@/lib/charges";
import { isMethod, validateInput } from "@/lib/types";

export const dynamic = "force-dynamic";

/** Endpoint publico usado pela pagina pay.mbway.pro/{loja}/{valor}. */
export async function POST(request: Request) {
  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return Response.json({ error: { code: "invalid_json", message: "Corpo invalido" } }, { status: 400 });
  }

  const slug = String(body.slug || "").trim();
  if (!slug) {
    return Response.json({ error: { code: "invalid_request", message: "Falta slug" } }, { status: 400 });
  }

  const merchant = await findMerchantBySlug(slug);
  if (!merchant || !merchant.active) {
    return Response.json({ error: { code: "not_found", message: "Loja inexistente" } }, { status: 404 });
  }

  if (!isMethod(body.method)) {
    return Response.json({ error: { code: "invalid_request", message: "method invalido" } }, { status: 400 });
  }

  const parsed = validateInput({
    amount: body.amount,
    method: body.method,
    customer: body.customer,
    reference: body.reference,
    metadata: { origem: "link-fixo" },
  });

  if (!parsed.ok) {
    return Response.json({ error: { code: "invalid_request", message: parsed.error } }, { status: 400 });
  }

  try {
    const { charge } = await createCharge(merchant, parsed.value, null);
    const out = serialize(charge);
    return Response.json(
      {
        id: out.id,
        status: out.status,
        method: out.method,
        amount: out.amount,
        currency: out.currency,
        instructions: out.instructions,
      },
      { status: 201 },
    );
  } catch (err) {
    const message = err instanceof Error ? err.message : "erro inesperado";
    return Response.json({ error: { code: "provider_error", message } }, { status: 502 });
  }
}
