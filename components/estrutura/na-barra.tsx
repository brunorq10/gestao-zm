"use client";

// Leva ações e abas da tela para a barra superior do computador (decisão de
// 30/11/2026: menos espaço vazio no topo). No celular, que não tem a barra,
// o conteúdo fica na própria página. A barra pertence ao layout e persiste
// entre as telas; cada tela preenche os espaços `#barra-abas` e `#barra-acoes`.
import { useSyncExternalStore } from "react";
import { createPortal } from "react-dom";

export type LugarBarra = "abas" | "acoes";

const semAssinatura = () => () => {};

/** O espaço da barra, depois de montada (no servidor, nada). */
function useLugar(lugar: LugarBarra): HTMLElement | null {
  return useSyncExternalStore(
    semAssinatura,
    () => document.getElementById(`barra-${lugar}`),
    () => null,
  );
}

export function NaBarra({ lugar, children, classeNaPagina }: { lugar: LugarBarra; children: React.ReactNode; classeNaPagina?: string }) {
  const alvo = useLugar(lugar);
  return (
    <>
      <div className={`md:hidden ${classeNaPagina ?? ""}`}>{children}</div>
      {alvo && createPortal(<div className="hidden md:contents">{children}</div>, alvo)}
    </>
  );
}

/** Variante para quem precisa desenhar diferente na barra e na página (abas). */
export function NaBarraOuPagina({ lugar, naBarra, naPagina }: { lugar: LugarBarra; naBarra: React.ReactNode; naPagina: React.ReactNode }) {
  const alvo = useLugar(lugar);
  return (
    <>
      <div className="md:hidden">{naPagina}</div>
      {alvo && createPortal(<div className="hidden md:contents">{naBarra}</div>, alvo)}
    </>
  );
}
