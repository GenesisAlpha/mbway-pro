export default function Home() {
  return (
    <main>
      <div className="wrap">
        <header className="site-header">
          <div className="brand">MBWAY<span>.PRO</span></div>
          <nav className="nav">
            <a href="#como">Como funciona</a>
            <a href="#api">API</a>
            <a href="/docs">Documentacao</a>
          </nav>
        </header>
      </div>

      <div className="wrap hero">
        <span className="eyebrow">Cobrancas em Portugal e Brasil</span>
        <h1>Cobra por MB WAY numa chamada.</h1>
        <p className="lead">
          Uma API, um link fixo e um webhook assinado para MB WAY, Multibanco, Bizum,
          cartao e PIX. O cliente recebe o pedido na app e aprova; nos so confirmamos
          depois de o gateway confirmar.
        </p>
        <div className="actions">
          <a className="btn btn-primary" href="#api">Ver a API</a>
          <a className="btn" href="/docs">Documentacao</a>
        </div>
      </div>

      <section id="como">
        <div className="wrap">
          <h2>Tres formas de cobrar, o mesmo nucleo</h2>
          <p>O mesmo registo de cobranca serve o link, a API e o checkout embutido.</p>
          <div className="grid">
            <div className="card">
              <h3>1. Link fixo</h3>
              <p>
                <code>pay.mbway.pro/loja/2500</code> — o cliente escolhe o meio,
                confirma os dados e paga. Sem instalacao.
              </p>
            </div>
            <div className="card">
              <h3>2. API</h3>
              <p>
                <code>POST /v1/charges</code> com chave propria, idempotencia e
                resposta com as instrucoes de pagamento.
              </p>
            </div>
            <div className="card">
              <h3>3. Checkout embutido</h3>
              <p>
                Uma janela sobre a sua pagina que recolhe nome, telemovel e valor,
                e apresenta os meios disponiveis.
              </p>
            </div>
          </div>
        </div>
      </section>

      <section>
        <div className="wrap">
          <h2>Meios e comportamento</h2>
          <p>Cada meio tem o seu estado e o seu tempo. A cobranca so fica paga por webhook.</p>
          <table>
            <thead>
              <tr>
                <th>Meio</th>
                <th>O que o cliente faz</th>
                <th>Confirmacao</th>
              </tr>
            </thead>
            <tbody>
              <tr><td>MB WAY</td><td>Aprova na app, ate 4 minutos</td><td>Webhook</td></tr>
              <tr><td>Multibanco</td><td>Paga com entidade e referencia</td><td>Webhook</td></tr>
              <tr><td>Bizum</td><td>Aprova na app do banco</td><td>Webhook</td></tr>
              <tr><td>Cartao</td><td>Paga na pagina segura</td><td>Webhook</td></tr>
              <tr><td>PIX</td><td>Le o QR ou cola o codigo</td><td>Webhook</td></tr>
            </tbody>
          </table>
        </div>
      </section>

      <section id="api">
        <div className="wrap">
          <h2>Uma chamada</h2>
          <p>Valores em centimos. A chave fica no servidor do merchant, nunca no browser.</p>
          <pre>
{`curl -X POST https://pay.mbway.pro/api/v1/charges \\
  -H "Authorization: Bearer mbp_xxx" \\
  -H "Idempotency-Key: venda-1042" \\
  -H "Content-Type: application/json" \\
  -d '{
    "amount": 2500,
    "method": "mbway",
    "customer": { "name": "Ana Silva", "phone": "+351912345678" },
    "reference": "venda-1042"
  }'`}
          </pre>
        </div>
      </section>

      <div className="wrap">
        <footer className="footer">
          <span>MBWAY.PRO — parte do ecossistema Atlas</span>
          <span>Estados: pendente, aguarda aprovacao, paga, falhou, expirada, reembolsada</span>
        </footer>
      </div>
    </main>
  );
}
