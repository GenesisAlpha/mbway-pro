export const metadata = { title: "Documentacao — MBWAY.PRO" };

export default function Docs() {
  return (
    <main className="wrap" style={{ paddingBottom: 80 }}>
      <header className="site-header">
        <a className="brand" href="/">MBWAY<span>.PRO</span></a>
        <nav className="nav">
          <a href="/">Inicio</a>
          <a href="#webhooks">Webhooks</a>
        </nav>
      </header>

      <section style={{ borderTop: "none" }}>
        <h2>API de cobrancas</h2>
        <p>
          Base: <code>https://pay.mbway.pro/api/v1</code>. Todos os valores sao inteiros
          em centimos. Datas em ISO 8601 UTC.
        </p>

        <h3>Autenticacao</h3>
        <pre>{`Authorization: Bearer mbp_xxxxxxxxxxxxxxxx`}</pre>
        <p className="note">
          A chave e mostrada uma unica vez na criacao da rota. Guarde-a no servidor. Rotacao
          disponivel por pedido ao suporte.
        </p>

        <h3>POST /charges</h3>
        <pre>{`{
  "amount": 2500,
  "method": "mbway",          // mbway | multibanco | bizum | card | pix
  "currency": "eur",          // opcional; PIX e sempre brl
  "reference": "venda-1042",  // opcional, devolvido no webhook
  "description": "Plano Pro",
  "customer": {
    "name": "Ana Silva",
    "phone": "+351912345678", // obrigatorio em mbway
    "email": "ana@exemplo.pt" // obrigatorio em multibanco
  },
  "metadata": { "pedido_id": "1042" }
}`}</pre>

        <p className="note">
          Cabecalho <code>Idempotency-Key</code> opcional: a mesma chave devolve a cobranca
          ja criada, sem cobrar duas vezes.
        </p>

        <h3>Resposta</h3>
        <pre>{`{
  "id": "6f1c...",
  "object": "charge",
  "status": "awaiting_action",
  "method": "mbway",
  "amount": 2500,
  "currency": "eur",
  "instructions": {
    "type": "mbway",
    "message": "Pedido enviado para a app MB WAY..."
  }
}`}</pre>

        <p>Instrucoes por meio:</p>
        <table>
          <thead>
            <tr><th>method</th><th>instructions</th></tr>
          </thead>
          <tbody>
            <tr><td>mbway</td><td><code>message</code> — pedido empurrado para a app</td></tr>
            <tr><td>multibanco</td><td><code>entity</code>, <code>reference</code>, <code>voucher_url</code></td></tr>
            <tr><td>bizum</td><td><code>url</code> ou <code>message</code></td></tr>
            <tr><td>card</td><td><code>url</code> — pagina segura da Stripe</td></tr>
            <tr><td>pix</td><td><code>qr_code</code>, <code>copy_paste</code></td></tr>
          </tbody>
        </table>

        <h3>GET /charges/:id</h3>
        <pre>{`curl https://pay.mbway.pro/api/v1/charges/6f1c... \\
  -H "Authorization: Bearer mbp_xxx"`}</pre>

        <h3>Erros</h3>
        <pre>{`{ "error": { "code": "invalid_request", "message": "customer.phone deve ser +3519XXXXXXXX" } }`}</pre>
        <p className="note">
          Codigos: <code>unauthorized</code>, <code>invalid_request</code>,
          <code>not_found</code>, <code>provider_error</code>.
        </p>
      </section>

      <section id="webhooks">
        <h2>Webhooks</h2>
        <p>
          Enviamos <code>POST</code> para o seu endpoint com o evento e a cobranca. Assinatura
          HMAC-SHA256 do corpo em <code>X-MBWAYPRO-Signature</code>, com o segredo da rota.
        </p>
        <pre>{`{
  "event": "cobranca.paid",
  "charge": { "id": "6f1c...", "status": "paid", "amount": 2500, "currency": "eur", "reference": "venda-1042" },
  "payload": { "provider": "stripe" }
}`}</pre>

        <p>Verificacao em Node:</p>
        <pre>{`import { createHmac, timingSafeEqual } from "node:crypto";

const expected = createHmac("sha256", process.env.MBWAYPRO_SECRET)
  .update(rawBody)
  .digest("hex");

const ok = timingSafeEqual(
  Buffer.from(expected),
  Buffer.from(request.headers["x-mbwaypro-signature"] || ""),
);`}</pre>

        <p className="note">
          Eventos: <code>cobranca.pending</code>, <code>cobranca.awaiting_action</code>,
          <code>cobranca.paid</code>, <code>cobranca.failed</code>, <code>cobranca.expired</code>,
          <code>cobranca.refunded</code>. Responda 2xx em menos de 5 s; reenviamos em falha.
        </p>
      </section>

      <section>
        <h2>Link fixo</h2>
        <pre>{`https://pay.mbway.pro/{slug-da-loja}/{valor-em-centimos}

https://pay.mbway.pro/loja-exemplo/2500   ->  25,00 EUR`}</pre>
        <p className="note">
          Sem virgulas no caminho: centimos evitam ambiguidade de moeda. O cliente escolhe
          o meio na pagina.
        </p>
      </section>
    </main>
  );
}
