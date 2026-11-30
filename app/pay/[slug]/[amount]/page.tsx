import { notFound } from "next/navigation";
import { findMerchantBySlug } from "@/lib/charges";
import { formatAmount } from "@/lib/types";
import ChargeForm from "./ChargeForm";

export const dynamic = "force-dynamic";

export default async function PayPage({
  params,
}: {
  params: Promise<{ slug: string; amount: string }>;
}) {
  const { slug, amount } = await params;
  const cents = Number(amount);

  if (!Number.isInteger(cents) || cents < 50) notFound();

  let merchant = null;
  try {
    merchant = await findMerchantBySlug(slug);
  } catch {
    merchant = null;
  }

  if (!merchant || !merchant.active) {
    return (
      <main className="pay-shell">
        <div className="pay-card">
          <div className="pay-store">MBWAY.PRO</div>
          <h1 style={{ fontSize: 28, margin: "10px 0 8px" }}>Link indisponivel</h1>
          <p className="note">
            Esta loja nao existe ou esta inativa. Confirme o endereco com quem lhe enviou o link.
          </p>
        </div>
      </main>
    );
  }

  return (
    <main className="pay-shell">
      <div className="pay-card">
        <div className="pay-store">{merchant.name}</div>
        <div className="pay-amount">{formatAmount(cents, "eur")}</div>
        <ChargeForm slug={merchant.slug} amount={cents} />
        <p className="note">
          Os dados sao usados apenas para processar este pagamento. A confirmacao
          chega por webhook ao comerciante; nunca por tempo decorrido.
        </p>
      </div>
    </main>
  );
}
