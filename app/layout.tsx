import type { Metadata } from "next";
import { cookies } from "next/headers";
import { Geist_Mono, Inter } from "next/font/google";
import { Toaster } from "@/components/ui/sonner";
import { COOKIE_TEMA, lerTema } from "@/lib/tema";
import "./globals.css";

const inter = Inter({
  variable: "--font-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Gestão — Método ZM",
  description: "Sistema interno de gestão da consultoria Método ZM",
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const tema = lerTema((await cookies()).get(COOKIE_TEMA)?.value);
  return (
    // As variáveis de fonte ficam no <html>: é nele que o globals.css aplica
    // font-sans; no <body> o <html> não as enxerga e cai na fonte serifada.
    <html lang="pt-BR" className={`${tema === "escuro" ? "dark " : ""}${inter.variable} ${geistMono.variable}`}>
      <body className="antialiased">
        {children}
        <Toaster />
      </body>
    </html>
  );
}
