import type Stripe from "stripe";
import { stripe } from "@/lib/stripe";
import type { ChargeInput, ChargeStatus } from "@/lib/types";
import { formatAmount } from "@/lib/types";

export type ProviderResult = {
  provider: string;
  provider_payment_id: string;
  status: ChargeStatus;
  instructions: Record<string, unknown>;
};

function mapStatus(status: Stripe.PaymentIntent.Status): ChargeStatus {
  switch (status) {
    case "succeeded":
      return "paid";
    case "processing":
    case "requires_confirmation":
      return "pending";
    case "requires_action":
      return "awaiting_action";
    case "canceled":
      return "expired";
    default:
      return "failed";
  }
}

function metadataFor(input: ChargeInput, chargeId: string): Record<string, string> {
  return {
    mbwaypro_charge_id: chargeId,
    ...(input.reference ? { reference: input.reference } : {}),
    ...(input.metadata || {}),
  };
}

/** MB WAY: pedido empurrado para a app, sem browser. */
async function mbway(input: ChargeInput, chargeId: string): Promise<ProviderResult> {
  const pi = await stripe().paymentIntents.create(
    {
      amount: input.amount,
      currency: input.currency,
      payment_method_types: ["mb_way"],
      payment_method_data: {
        type: "mb_way",
        billing_details: {
          name: input.customer?.name,
          phone: input.customer?.phone,
        },
      },
      confirm: true,
      description: input.description || `Cobranca ${formatAmount(input.amount, input.currency || "eur")}`,
      metadata: metadataFor(input, chargeId),
    },
    { idempotencyKey: `pi_${chargeId}` },
  );

  return {
    provider: "stripe",
    provider_payment_id: pi.id,
    status: mapStatus(pi.status),
    instructions: {
      type: "mbway",
      message: "Pedido enviado para a app MB WAY. Tens 4 minutos para aprovar.",
    },
  };
}

/** Multibanco: entidade + referencia, pagavel em homebanking ou ATM. */
async function multibanco(input: ChargeInput, chargeId: string): Promise<ProviderResult> {
  const pi = await stripe().paymentIntents.create(
    {
      amount: input.amount,
      currency: input.currency,
      payment_method_types: ["multibanco"],
      payment_method_data: {
        type: "multibanco",
        billing_details: { name: input.customer?.name, email: input.customer?.email },
      },
      confirm: true,
      description: input.description || "Cobranca Multibanco",
      metadata: metadataFor(input, chargeId),
    },
    { idempotencyKey: `pi_${chargeId}` },
  );

  const details = (pi.next_action as { multibanco_display_details?: Record<string, unknown> } | null)
    ?.multibanco_display_details;

  return {
    provider: "stripe",
    provider_payment_id: pi.id,
    status: mapStatus(pi.status),
    instructions: {
      type: "multibanco",
      entity: details?.entity ?? null,
      reference: details?.reference ?? null,
      expires_at: details?.expires_at ?? null,
      voucher_url: details?.hosted_voucher_url ?? null,
    },
  };
}

/** Bizum: pedido empurrado para a app do banco; a Stripe devolve redirect quando existe. */
async function bizum(input: ChargeInput, chargeId: string): Promise<ProviderResult> {
  const pi = await stripe().paymentIntents.create(
    {
      amount: input.amount,
      currency: input.currency,
      payment_method_types: ["bizum"],
      payment_method_data: {
        type: "bizum",
        billing_details: { name: input.customer?.name, phone: input.customer?.phone },
      },
      confirm: true,
      description: input.description || "Cobranca Bizum",
      metadata: metadataFor(input, chargeId),
    },
    { idempotencyKey: `pi_${chargeId}` },
  );

  const redirect = (pi.next_action as { redirect_to_url?: { url: string } } | null)?.redirect_to_url;

  return {
    provider: "stripe",
    provider_payment_id: pi.id,
    status: mapStatus(pi.status),
    instructions: redirect
      ? { type: "redirect", url: redirect.url }
      : { type: "bizum", message: "Pedido enviado para a app do teu banco." },
  };
}

/** Cartao: Checkout alojado pela Stripe (unico meio que exige browser). */
async function card(input: ChargeInput, chargeId: string, returnBase: string): Promise<ProviderResult> {
  const session = await stripe().checkout.sessions.create(
    {
      mode: "payment",
      payment_method_types: ["card"],
      line_items: [
        {
          quantity: 1,
          price_data: {
            currency: input.currency,
            unit_amount: input.amount,
            product_data: { name: input.description || "Pagamento" },
          },
        },
      ],
      customer_email: input.customer?.email,
      success_url: `${returnBase}/obrigado?cobranca=${chargeId}`,
      cancel_url: `${returnBase}/cancelado?cobranca=${chargeId}`,
      metadata: metadataFor(input, chargeId),
      payment_intent_data: { metadata: metadataFor(input, chargeId) },
    },
    { idempotencyKey: `cs_${chargeId}` },
  );

  return {
    provider: "stripe",
    provider_payment_id: session.payment_intent ? String(session.payment_intent) : session.id,
    status: "awaiting_action",
    instructions: { type: "redirect", url: session.url },
  };
}

export async function createStripeCharge(
  input: ChargeInput,
  chargeId: string,
  returnBase: string,
): Promise<ProviderResult> {
  switch (input.method) {
    case "mbway":
      return mbway(input, chargeId);
    case "multibanco":
      return multibanco(input, chargeId);
    case "bizum":
      return bizum(input, chargeId);
    case "card":
      return card(input, chargeId, returnBase);
    default:
      throw new Error(`Meio ${input.method} nao e Stripe`);
  }
}
