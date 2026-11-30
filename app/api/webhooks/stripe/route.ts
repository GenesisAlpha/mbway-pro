import type Stripe from "stripe";
import { stripe } from "@/lib/stripe";
import { applyProviderStatus } from "@/lib/charges";

export const dynamic = "force-dynamic";

const EVENTS: Record<string, string> = {
  "payment_intent.succeeded": "succeeded",
  "payment_intent.payment_failed": "failed",
  "payment_intent.canceled": "canceled",
  "payment_intent.processing": "processing",
};

export async function POST(request: Request) {
  const secret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!secret) {
    return Response.json({ error: "webhook nao configurado" }, { status: 500 });
  }

  const signature = request.headers.get("stripe-signature");
  if (!signature) return Response.json({ error: "sem assinatura" }, { status: 400 });

  const raw = await request.text();
  let event: Stripe.Event;
  try {
    event = stripe().webhooks.constructEvent(raw, signature, secret);
  } catch {
    return Response.json({ error: "assinatura invalida" }, { status: 400 });
  }

  try {
    if (event.type in EVENTS) {
      const pi = event.data.object as Stripe.PaymentIntent;
      await applyProviderStatus(pi.id, EVENTS[event.type], { event: event.id, type: event.type });
    } else if (event.type === "checkout.session.completed") {
      const session = event.data.object as Stripe.Checkout.Session;
      if (session.payment_intent) {
        await applyProviderStatus(String(session.payment_intent), "succeeded", {
          event: event.id,
          type: event.type,
        });
      }
    }
  } catch {
    return Response.json({ error: "falha ao processar" }, { status: 500 });
  }

  return Response.json({ received: true });
}
