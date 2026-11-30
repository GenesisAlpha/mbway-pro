"use client";

import { useEffect, useRef, useState } from "react";

type Instructions = {
  type?: string;
  message?: string;
  url?: string;
  entity?: string | null;
  reference?: string | null;
  voucher_url?: string | null;
  qr_code?: string | null;
  copy_paste?: string | null;
};

type Result = {
  id: string;
  status: string;
  method: string;
  amount: number;
  currency: string;
  instructions?: Instructions;
};

const LABELS: Record<string, string> = {
  mbway: "MB WAY",
  multibanco: "Multibanco",
  card: "Cartao",
  bizum: "Bizum",
};

const STATUS_TEXT: Record<string, string> = {
  pending: "A processar...",
  awaiting_action: "A aguardar a tua aprovacao",
  paid: "Pagamento confirmado",
  failed: "Pagamento recusado",
  expired: "Pedido expirado",
  refunded: "Reembolsado",
};

export default function ChargeForm({ slug, amount }: { slug: string; amount: number }) {
  const [method, setMethod] = useState("mbway");
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("+351");
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState<Result | null>(null);
  const polling = useRef<ReturnType<typeof setInterval> | null>(null);

  const finishPolling = () => {
    if (polling.current) {
      clearInterval(polling.current);
      polling.current = null;
    }
  };

  useEffect(() => finishPolling, []);

  useEffect(() => {
    if (!result || !["pending", "awaiting_action"].includes(result.status)) return;
    finishPolling();
    polling.current = setInterval(async () => {
      try {
        const res = await fetch(`/api/public/charges/${result.id}?slug=${encodeURIComponent(slug)}`);
        if (!res.ok) return;
        const data = (await res.json()) as { status: string; instructions?: Instructions };
        setResult((prev) => (prev ? { ...prev, status: data.status, instructions: data.instructions ?? prev.instructions } : prev));
        if (!["pending", "awaiting_action"].includes(data.status)) finishPolling();
      } catch {
        /* mantem o estado anterior */
      }
    }, 4000);
  }, [result?.id, result?.status, slug]);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setError("");
    setLoading(true);

    try {
      const res = await fetch("/api/public/charges", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          slug,
          amount,
          method,
          customer: { name: name.trim(), phone: phone.trim(), email: email.trim() },
        }),
      });
      const data = (await res.json()) as Result & { error?: { message?: string } };
      if (!res.ok) {
        setError(data?.error?.message || "Nao foi possivel iniciar o pagamento.");
        return;
      }
      setResult(data);
      if (data.instructions?.type === "redirect" && data.instructions.url) {
        window.location.href = data.instructions.url;
      }
    } catch {
      setError("Falha de rede. Tenta novamente.");
    } finally {
      setLoading(false);
    }
  }

  if (result) {
    const ins = result.instructions || {};
    return (
      <div>
        <p>
          <span className={`badge ${result.status === "paid" ? "ok" : ""}`}>
            {STATUS_TEXT[result.status] || result.status}
          </span>
        </p>

        {ins.type === "multibanco" && (
          <div className="result">
            <strong>Dados para pagamento</strong>
            <dl>
              <dt>Entidade</dt>
              <dd>{ins.entity}</dd>
              <dt>Referencia</dt>
              <dd>{ins.reference}</dd>
            </dl>
            <p className="note">Paga no homebanking ou num ATM. O estado atualiza aqui.</p>
          </div>
        )}

        {ins.type === "mbway" && <p className="result">{ins.message}</p>}

        {ins.type === "pix" && (
          <div className="result">
            <strong>PIX</strong>
            {ins.copy_paste && <p className="copy">{ins.copy_paste}</p>}
          </div>
        )}

        {ins.type === "redirect" && ins.url && (
          <p className="result">
            <a className="btn btn-primary" href={ins.url}>Continuar para o pagamento</a>
          </p>
        )}

        <p className="note">Podes fechar esta janela. O comerciante recebe a confirmacao por webhook.</p>
      </div>
    );
  }

  return (
    <form onSubmit={submit}>
      <div className="field">
        <label htmlFor="name">Nome</label>
        <input id="name" value={name} onChange={(e) => setName(e.target.value)} required autoComplete="name" />
      </div>

      <div className="methods">
        {Object.keys(LABELS).map((key) => (
          <button
            key={key}
            type="button"
            className="method"
            aria-pressed={method === key}
            onClick={() => setMethod(key)}
          >
            {LABELS[key]}
          </button>
        ))}
      </div>

      {method === "mbway" && (
        <div className="field">
          <label htmlFor="phone">Telemovel (MB WAY)</label>
          <input
            id="phone"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="+351912345678"
            inputMode="tel"
            required
          />
        </div>
      )}

      {method !== "mbway" && (
        <div className="field">
          <label htmlFor="email">Email</label>
          <input
            id="email"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="nome@exemplo.pt"
            required
          />
        </div>
      )}

      <button className="btn btn-primary" style={{ width: "100%", marginTop: 8 }} disabled={loading}>
        {loading ? "A iniciar..." : `Pagar com ${LABELS[method]}`}
      </button>

      {error && <p className="error">{error}</p>}
    </form>
  );
}
