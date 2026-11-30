export type Method = "mbway" | "multibanco" | "bizum" | "card" | "pix";

export type ChargeStatus =
  | "pending"
  | "awaiting_action"
  | "paid"
  | "failed"
  | "expired"
  | "refunded";

export type Customer = {
  name?: string;
  phone?: string;
  email?: string;
  nif?: string;
};

export type ChargeInput = {
  amount: number; // centimos
  currency: string;
  method: Method;
  customer?: Customer;
  reference?: string;
  description?: string;
  metadata?: Record<string, string>;
};

export const METHODS: Method[] = ["mbway", "multibanco", "bizum", "card", "pix"];

export function isMethod(value: unknown): value is Method {
  return typeof value === "string" && (METHODS as string[]).includes(value);
}

/** EUR por omissao; PIX e sempre BRL. */
export function currencyFor(method: Method, requested?: string): string {
  if (method === "pix") return "brl";
  return (requested || "eur").toLowerCase();
}

export function formatAmount(cents: number, currency: string): string {
  return new Intl.NumberFormat("pt-PT", {
    style: "currency",
    currency: currency.toUpperCase(),
  }).format(cents / 100);
}

export function validateInput(body: unknown): { ok: true; value: ChargeInput } | { ok: false; error: string } {
  if (!body || typeof body !== "object") return { ok: false, error: "corpo invalido" };
  const b = body as Record<string, unknown>;

  const amount = Number(b.amount);
  if (!Number.isInteger(amount) || amount < 50) {
    return { ok: false, error: "amount deve ser inteiro em centimos (minimo 50)" };
  }
  if (!isMethod(b.method)) return { ok: false, error: "method invalido" };

  const method = b.method;
  const customer = (b.customer && typeof b.customer === "object" ? b.customer : {}) as Customer;
  const metadata = (b.metadata && typeof b.metadata === "object" ? b.metadata : {}) as Record<string, string>;

  if (method === "mbway") {
    const phone = String(customer.phone || "").trim();
    if (!/^\+3519\d{8}$/.test(phone)) {
      return { ok: false, error: "customer.phone deve ser +3519XXXXXXXX" };
    }
    customer.phone = phone;
  }
  if (method === "multibanco" && !String(customer.email || "").includes("@")) {
    return { ok: false, error: "customer.email obrigatorio para Multibanco" };
  }
  if (method === "pix" && !String(customer.name || "").trim()) {
    return { ok: false, error: "customer.name obrigatorio para PIX" };
  }

  return {
    ok: true,
    value: {
      amount,
      method,
      currency: currencyFor(method, typeof b.currency === "string" ? b.currency : undefined),
      customer,
      reference: typeof b.reference === "string" ? b.reference.slice(0, 120) : undefined,
      description: typeof b.description === "string" ? b.description.slice(0, 200) : undefined,
      metadata,
    },
  };
}
