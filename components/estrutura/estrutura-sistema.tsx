"use client";

// Moldura das telas internas: menu lateral escuro fixo no computador, com
// barra superior (sanduíche + onde estou + data); o sanduíche recolhe o menu
// a uma faixa de ícones. No celular, barra superior com menu em gaveta (a
// fila de trocas e a ficha da aluna são usadas no telefone — CLAUDE.md).
import { ChevronDown, ChevronRight, ClipboardCheck, Dumbbell, Handshake, House, KeyRound, LogOut, Menu, SlidersHorizontal, type LucideIcon, UserRound, Wallet } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { BotaoSair } from "@/components/estrutura/botao-sair";
import { BotaoTema } from "@/components/estrutura/botao-tema";
import { BuscaGlobal } from "@/components/estrutura/busca-global";
import { Logotipo } from "@/components/estrutura/logotipo";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { COOKIE_MENU, type GrupoMenu, type IconeMenu, type ItemMenu } from "@/lib/navegacao";
import type { Tema } from "@/lib/tema";

const ICONES: Record<IconeMenu, LucideIcon> = { inicio: House, comercial: Handshake, alunas: UserRound, onboarding: ClipboardCheck, trocas: Dumbbell, financeiro: Wallet, cadastros: SlidersHorizontal };

// Rotas sem item próprio no menu, mostradas sob o módulo a que pertencem.
const ROTAS_SEM_MENU: Record<string, string> = { "/contratos": "/alunas" };

const BOTAO_MENU = "text-sidebar-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground";

type Props = {
  usuario: { nome: string; email: string };
  menu: readonly GrupoMenu[];
  tema: Tema;
  /** Menu lateral do computador recolhido a ícones (cookie `menu`). */
  recolhido: boolean;
  children: React.ReactNode;
};

export function EstruturaSistema({ usuario, menu, tema, recolhido: recolhidoInicial, children }: Props) {
  const [menuAberto, setMenuAberto] = useState(false);
  const [recolhido, setRecolhido] = useState(recolhidoInicial);

  function alternarRecolhido() {
    const proximo = !recolhido;
    document.cookie = `${COOKIE_MENU}=${proximo ? "recolhido" : "expandido"}; path=/; max-age=31536000; samesite=lax`;
    setRecolhido(proximo);
  }

  return (
    <div className={`min-h-svh md:grid md:transition-[grid-template-columns] md:duration-200 ${recolhido ? "md:grid-cols-[4.5rem_1fr]" : "md:grid-cols-[16rem_1fr]"}`}>
      {/* Computador */}
      <aside id="menu-lateral" className="hidden overflow-hidden bg-sidebar text-sidebar-foreground md:sticky md:top-0 md:flex md:h-svh md:flex-col">
        <Marca recolhido={recolhido} />
        <Navegacao menu={menu} recolhido={recolhido} />
        <Rodape usuario={usuario} tema={tema} recolhido={recolhido} />
      </aside>

      {/* Celular */}
      <header className="sticky top-0 z-40 flex h-14 items-center justify-between bg-sidebar px-2 text-sidebar-foreground md:hidden">
        <div className="flex items-center gap-2.5 px-2">
          <Logotipo />
          <span className="font-semibold text-white">Método ZM</span>
        </div>
        <div className="flex items-center">
          <BuscaGlobal variante="icone" />
        <Sheet open={menuAberto} onOpenChange={setMenuAberto}>
          <SheetTrigger asChild>
            <Button variant="ghost" size="icon" aria-label="Abrir menu" className={BOTAO_MENU}>
              <Menu className="size-5" />
            </Button>
          </SheetTrigger>
          <SheetContent side="left" className="w-72 border-sidebar-border bg-sidebar p-0 text-sidebar-foreground">
            <SheetTitle className="sr-only">Menu</SheetTitle>
            <SheetDescription className="sr-only">Navegação principal do sistema</SheetDescription>
            <div className="flex h-full flex-col">
              <Marca />
              <Navegacao menu={menu} aoNavegar={() => setMenuAberto(false)} />
              <Rodape usuario={usuario} tema={tema} />
            </div>
          </SheetContent>
        </Sheet>
        </div>
      </header>

      {/* Computador: a barra fica parada e só o conteúdo (main) rola. Telas
          com listagem (data-tela-fixa) ocupam a altura toda e rolam só a
          lista — filtros e cabeçalho da tabela ficam congelados (globals.css). */}
      <div className="flex min-w-0 flex-col md:h-svh">
        <BarraSuperior menu={menu} recolhido={recolhido} aoAlternar={alternarRecolhido} />
        <main className="min-w-0 md:min-h-0 md:flex-1 md:overflow-y-auto">
          <div className="mx-auto w-full max-w-[1440px] px-4 py-5 md:px-8 lg:has-[[data-tela-fixa]]:h-full">{children}</div>
        </main>
      </div>
    </div>
  );
}


function Marca({ recolhido = false }: { recolhido?: boolean }) {
  return (
    <div className={`flex h-16 shrink-0 items-center gap-3 border-b border-sidebar-border ${recolhido ? "justify-center px-0" : "px-5"}`}>
      <Logotipo />
      <div className={`leading-tight whitespace-nowrap ${recolhido ? "sr-only" : ""}`}>
        <p className="text-sm font-semibold text-white">Método ZM</p>
        <p className="text-xs text-sidebar-muted">Gestão da consultoria</p>
      </div>
    </div>
  );
}

// Onde estou: grupo do menu › tela, mais a data de hoje (fuso de São Paulo).
function BarraSuperior({ menu, recolhido, aoAlternar }: { menu: readonly GrupoMenu[]; recolhido: boolean; aoAlternar: () => void }) {
  const caminho = usePathname();
  const atual = itemAtual(menu, caminho);
  const hoje = new Intl.DateTimeFormat("pt-BR", { timeZone: "America/Sao_Paulo", weekday: "long", day: "numeric", month: "long" }).format(new Date());
  const rotulo = recolhido ? "Expandir menu" : "Recolher menu";
  return (
    <div className="group/barra z-30 hidden h-16 shrink-0 items-center gap-4 border-b bg-card pr-8 pl-4 md:flex">
      <div className="flex shrink-0 items-center gap-2">
        <Button variant="ghost" size="icon" onClick={aoAlternar} aria-label={rotulo} title={rotulo} aria-expanded={!recolhido} aria-controls="menu-lateral" className="text-muted-foreground hover:text-foreground aria-expanded:bg-transparent aria-expanded:hover:bg-muted">
          <Menu className="size-5" />
        </Button>
      <nav aria-label="Localização" className="flex items-center gap-1.5 text-sm">
        {atual?.grupo && (
          <>
            <span className="text-texto-terciario">{atual.grupo}</span>
            <ChevronRight className="size-3.5 text-texto-terciario" />
          </>
        )}
        <span className="font-medium">{atual?.item.rotulo ?? "Método ZM"}</span>
      </nav>
      </div>
      {/* Preenchidos pela tela aberta (components/estrutura/na-barra.tsx). */}
      <div id="barra-abas" className="flex h-full min-w-0 items-stretch overflow-x-auto [scrollbar-width:none] has-[nav]:border-l has-[nav]:pl-3" />
      {/* Falta espaço: a busca encolhe primeiro (até virar só a lupa), as abas por último. */}
      <div className="ml-auto flex min-w-10 shrink-[1000] justify-end">
        <BuscaGlobal variante="barra" />
      </div>
      <div id="barra-acoes" className="flex shrink-0 items-center gap-2 empty:hidden" />
      <p className="hidden shrink-0 text-sm text-muted-foreground first-letter:uppercase xl:block xl:group-has-[#barra-abas_nav]/barra:hidden" suppressHydrationWarning>
        {hoje}
      </p>
    </div>
  );
}

/** Tamanho do endereço do item que casa com o caminho (o mais específico vence); null se não casa. */
function casamento(item: ItemMenu, caminho: string): number | null {
  const bases = item.prefixos ?? [item.href];
  const casadas = bases.filter((b) => (b === "/" ? caminho === "/" : caminho.startsWith(b)));
  return casadas.length ? Math.max(...casadas.map((b) => b.length)) : null;
}

function itemAtual(menu: readonly GrupoMenu[], caminho: string) {
  const prefixo = Object.keys(ROTAS_SEM_MENU).find((r) => caminho.startsWith(r));
  const alvo = prefixo ? ROTAS_SEM_MENU[prefixo]! : caminho;
  let melhor: { grupo: string | null; item: ItemMenu; tamanho: number } | undefined;
  for (const g of menu)
    for (const item of g.itens) {
      const base = casamento(item, alvo);
      if (base !== null && (!melhor || base > melhor.tamanho)) melhor = { grupo: g.rotulo, item, tamanho: base };
    }
  return melhor;
}

function Navegacao({ menu, aoNavegar, recolhido = false }: { menu: readonly GrupoMenu[]; aoNavegar?: () => void; recolhido?: boolean }) {
  // Recolhido: todos os ícones visíveis; o título do grupo vira um divisor.
  if (recolhido)
    return (
      <nav aria-label="Principal" className="flex flex-1 flex-col gap-2 overflow-x-hidden overflow-y-auto px-3 py-4">
        {menu.map((grupo, i) => (
          <div key={grupo.rotulo ?? i} className="flex flex-col gap-2">
            {grupo.rotulo !== null && <div role="separator" aria-label={grupo.rotulo} className="mx-2 border-t border-sidebar-border" />}
            <ListaItens itens={grupo.itens} recolhido />
          </div>
        ))}
      </nav>
    );
  return (
    <nav aria-label="Principal" className="flex flex-1 flex-col gap-4 overflow-y-auto px-3 py-4">
      {menu.map((grupo, i) =>
        grupo.rotulo === null ? (
          <ListaItens key={i} itens={grupo.itens} aoNavegar={aoNavegar} />
        ) : (
          <Grupo key={grupo.rotulo} rotulo={grupo.rotulo} itens={grupo.itens} aoNavegar={aoNavegar} />
        ),
      )}
    </nav>
  );
}

// Categoria recolhível; começa aberta.
function Grupo({ rotulo, itens, aoNavegar }: { rotulo: string; itens: readonly ItemMenu[]; aoNavegar?: () => void }) {
  const [aberto, setAberto] = useState(true);
  const id = `grupo-${rotulo.toLowerCase().replace(/\W+/g, "-")}`;
  return (
    <div className="flex flex-col gap-1">
      <button
        type="button"
        onClick={() => setAberto(!aberto)}
        aria-expanded={aberto}
        aria-controls={id}
        className="flex min-h-11 items-center justify-between rounded-lg px-3 text-[0.6875rem] font-semibold tracking-wider text-sidebar-muted uppercase transition-colors hover:text-sidebar-accent-foreground"
      >
        {rotulo}
        <ChevronDown className={`size-4 transition-transform ${aberto ? "" : "-rotate-90"}`} />
      </button>
      {aberto && (
        <div id={id}>
          <ListaItens itens={itens} aoNavegar={aoNavegar} />
        </div>
      )}
    </div>
  );
}

function ListaItens({ itens, aoNavegar, recolhido = false }: { itens: readonly ItemMenu[]; aoNavegar?: () => void; recolhido?: boolean }) {
  const caminho = usePathname();
  return (
    <div className="flex flex-col gap-0.5">
      {itens.map((item) => {
        const Icone = ICONES[item.icone];
        const ativo = casamento(item, caminho) !== null;
        return (
          <Link
            key={item.href}
            href={item.href}
            onClick={aoNavegar}
            aria-current={ativo ? "page" : undefined}
            title={recolhido ? [item.rotulo, item.contador?.descricao].filter(Boolean).join(" — ") : item.contador?.descricao}
            className={`group relative flex min-h-11 items-center gap-3 rounded-lg text-sm font-medium whitespace-nowrap text-sidebar-foreground transition-colors hover:bg-sidebar-accent hover:text-sidebar-accent-foreground aria-[current=page]:bg-sidebar-primary/20 aria-[current=page]:text-white ${recolhido ? "justify-center px-0" : "px-3"}`}
          >
            <span aria-hidden className="absolute inset-y-2 left-0 hidden w-0.5 rounded-full bg-sidebar-primary group-aria-[current=page]:block" />
            <Icone className="size-[1.125rem] shrink-0 opacity-80 group-aria-[current=page]:text-indigo-300 group-aria-[current=page]:opacity-100" />
            <span className={recolhido ? "sr-only" : undefined}>{item.rotulo}</span>
            {item.contador && (
              <>
                <span className="sr-only">: {item.contador.descricao}</span>
                <span
                  aria-hidden
                  data-contador={item.icone}
                  className={
                    recolhido
                      ? "absolute top-1.5 right-2 flex min-w-4 items-center justify-center rounded-full bg-status-atrasada px-1 text-[10px] leading-4 font-semibold text-white ring-2 ring-sidebar"
                      : "ml-auto flex min-w-5 items-center justify-center rounded-full bg-status-atrasada px-1.5 text-[11px] leading-5 font-semibold text-white tabular-nums"
                  }
                >
                  {item.contador.valor}
                </span>
              </>
            )}
          </Link>
        );
      })}
    </div>
  );
}

function Rodape({ usuario, tema, recolhido = false }: { usuario: { nome: string; email: string }; tema: Tema; recolhido?: boolean }) {
  const iniciais = usuario.nome
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]!.toUpperCase())
    .join("");
  return (
    <div className="flex flex-col gap-1 border-t border-sidebar-border p-3">
      {/* Recolhido: sem o avatar, para os ícones caberem em tela de notebook. */}
      <div className={recolhido ? "sr-only" : "flex items-center gap-3 px-2 py-1.5"}>
        <span aria-hidden className="flex size-9 shrink-0 items-center justify-center rounded-full bg-white/10 text-xs font-semibold text-white">
          {iniciais}
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-medium text-white">{usuario.nome}</p>
          <p className="truncate text-xs text-sidebar-muted">{usuario.email}</p>
        </div>
      </div>
      <div className={`flex items-center gap-1 ${recolhido ? "flex-col" : ""}`}>
        <BotaoTema inicial={tema} className={BOTAO_MENU} />
        <Button variant="ghost" size="icon" asChild className={BOTAO_MENU}>
          <Link href="/trocar-senha" aria-label="Trocar senha" title="Trocar senha">
            <KeyRound className="size-4" />
          </Link>
        </Button>
        <BotaoSair variant="ghost" size="icon" aria-label="Sair" title={recolhido ? `Sair (${usuario.nome})` : "Sair"} className={`${BOTAO_MENU} ${recolhido ? "" : "ml-auto"}`}>
          <LogOut className="size-4" />
        </BotaoSair>
      </div>
    </div>
  );
}
