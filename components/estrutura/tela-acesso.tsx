import { CalendarClock, ClipboardCheck, Wallet } from "lucide-react";
import { Logotipo } from "@/components/estrutura/logotipo";

// Moldura das telas fora do sistema (entrar, trocar senha): painel da marca
// à esquerda no computador; no celular, só o formulário com a marca no topo.
const DESTAQUES = [
  { icone: CalendarClock, texto: "Semana 7 e trocas de treino calculadas pelo sistema" },
  { icone: Wallet, texto: "Financeiro em uma fonte única: vendido, recebido e líquido" },
  { icone: ClipboardCheck, texto: "Onboarding, renovações e funil comercial em um só lugar" },
];

export function TelaAcesso({ titulo, descricao, children }: { titulo: string; descricao: string; children: React.ReactNode }) {
  return (
    <div className="grid min-h-svh lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
      <aside className="relative hidden overflow-hidden bg-sidebar p-12 text-sidebar-foreground lg:flex lg:flex-col lg:justify-between">
        <div aria-hidden className="pointer-events-none absolute -top-40 -right-40 size-[28rem] rounded-full bg-indigo-500/20 blur-3xl" />
        <div aria-hidden className="pointer-events-none absolute -bottom-48 -left-32 size-[26rem] rounded-full bg-indigo-400/10 blur-3xl" />
        <div className="relative flex items-center gap-3">
          <Logotipo grande />
          <span className="text-lg font-semibold text-white">Método ZM</span>
        </div>
        <div className="relative max-w-md">
          <p className="text-3xl leading-tight font-semibold tracking-tight text-white">Gestão da consultoria online, do primeiro contato à renovação.</p>
          <ul className="mt-10 flex flex-col gap-5">
            {DESTAQUES.map(({ icone: Icone, texto }) => (
              <li key={texto} className="flex items-center gap-3 text-sm">
                <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-white/[0.07] text-indigo-300 ring-1 ring-white/10">
                  <Icone className="size-[1.125rem]" />
                </span>
                {texto}
              </li>
            ))}
          </ul>
        </div>
        <p className="relative text-xs text-sidebar-muted">Uso interno · acesso restrito à equipe</p>
      </aside>

      <main className="flex items-center justify-center px-4 py-10 sm:px-8">
        <div className="w-full max-w-sm">
          <div className="mb-8 flex items-center gap-3 lg:hidden">
            <Logotipo grande />
            <span className="text-lg font-semibold">Método ZM</span>
          </div>
          <h1 className="text-2xl font-semibold tracking-tight">{titulo}</h1>
          <p className="mt-2 mb-8 text-sm text-muted-foreground">{descricao}</p>
          {children}
        </div>
      </main>
    </div>
  );
}
