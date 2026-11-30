export const metadata = { title: "Pagamento confirmado — MBWAY.PRO" };

export default function Obrigado() {
  return (
    <main className="pay-shell">
      <div className="pay-card">
        <div className="pay-store">MBWAY.PRO</div>
        <h1 style={{ fontSize: 30, margin: "10px 0 8px" }}>Pagamento recebido</h1>
        <p className="note">
          O estado final e confirmado pelo gateway. Se o pagamento estiver em processamento,
          o comerciante recebe o webhook assim que for liquidado.
        </p>
      </div>
    </main>
  );
}
