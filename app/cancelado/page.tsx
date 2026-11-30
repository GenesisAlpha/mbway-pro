export const metadata = { title: "Pagamento cancelado — MBWAY.PRO" };

export default function Cancelado() {
  return (
    <main className="pay-shell">
      <div className="pay-card">
        <div className="pay-store">MBWAY.PRO</div>
        <h1 style={{ fontSize: 30, margin: "10px 0 8px" }}>Pagamento cancelado</h1>
        <p className="note">Nada foi cobrado. Podes voltar ao link e tentar novamente.</p>
      </div>
    </main>
  );
}
