import Image from "next/image";
import marca from "@/public/marca/metodo-zm.png";

// Moldura das telas fora do sistema (entrar, trocar senha): a identidade
// visual da marca à esquerda no computador (11/12/2026); no celular, a marca
// em faixa no topo e o formulário abaixo. O fundo do painel é o mesmo azul da
// imagem (--marca-fundo), para ela se fundir ao painel.
const TEXTO_ALTERNATIVO = "Amanda Moreira Personal Trainer — Método ZM, do zero à musa";

export function TelaAcesso({ titulo, descricao, children }: { titulo: string; descricao: string; children: React.ReactNode }) {
  return (
    <div className="grid min-h-svh lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
      <aside className="hidden items-center justify-center bg-marca-fundo p-12 lg:flex">
        <Image src={marca} alt={TEXTO_ALTERNATIVO} priority className="h-auto w-full max-w-lg" sizes="(min-width: 1024px) 512px, 0px" />
      </aside>

      <main className="flex items-center justify-center px-4 py-10 sm:px-8">
        <div className="w-full max-w-sm">
          <div className="mb-8 flex justify-center rounded-xl bg-marca-fundo px-6 py-4 lg:hidden">
            <Image src={marca} alt={TEXTO_ALTERNATIVO} priority className="h-auto w-full max-w-60" sizes="240px" />
          </div>
          <h1 className="text-2xl font-semibold tracking-tight">{titulo}</h1>
          <p className="mt-2 mb-8 text-sm text-muted-foreground">{descricao}</p>
          {children}
        </div>
      </main>
    </div>
  );
}
