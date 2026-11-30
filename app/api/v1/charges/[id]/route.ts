import { getCharge, findMerchantByKeyHash, serialize } from "@/lib/charges";
import { hashApiKey } from "@/lib/keys";

export const dynamic = "force-dynamic";

export async function GET(request: Request, ctx: { params: Promise<{ id: string }> }) {
  const raw = (request.headers.get("authorization") || "").replace(/^Bearer\s+/i, "").trim();
  const merchant = raw ? await findMerchantByKeyHash(hashApiKey(raw)) : null;
  if (!merchant) {
    return Response.json({ error: { code: "unauthorized", message: "Chave API invalida" } }, { status: 401 });
  }

  const { id } = await ctx.params;
  const charge = await getCharge(merchant.id, id);
  if (!charge) {
    return Response.json({ error: { code: "not_found", message: "Cobranca inexistente" } }, { status: 404 });
  }

  return Response.json(serialize(charge));
}
