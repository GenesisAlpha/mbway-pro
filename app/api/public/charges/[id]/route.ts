import { db } from "@/lib/db";

export const dynamic = "force-dynamic";

/** Polling leve do estado, limitado a loja dona da cobranca. */
export async function GET(request: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const slug = new URL(request.url).searchParams.get("slug") || "";

  const { data } = await db()
    .from("charges")
    .select("id, status, method, amount, currency, instructions, merchants!inner(slug)")
    .eq("id", id)
    .maybeSingle();

  const row = data as (Record<string, unknown> & { merchants?: { slug: string } }) | null;
  if (!row || row.merchants?.slug !== slug) {
    return Response.json({ error: { code: "not_found", message: "Cobranca inexistente" } }, { status: 404 });
  }

  return Response.json({
    id: row.id,
    status: row.status,
    method: row.method,
    amount: row.amount,
    currency: row.currency,
    instructions: row.instructions,
  });
}
