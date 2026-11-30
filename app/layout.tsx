import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "MBWAY.PRO — cobrancas por MB WAY, Multibanco e PIX",
  description:
    "Cobra por MB WAY, Multibanco, Bizum, cartao e PIX com uma API unica, link fixo e webhooks assinados.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-PT">
      <body>{children}</body>
    </html>
  );
}
