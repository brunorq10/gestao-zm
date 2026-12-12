"use client";

// Financeiro por aluno (11/12/2026): clicar no nome abre, logo abaixo da
// venda, as parcelas dela — com a baixa na própria linha. As células e o
// detalhe vêm prontos do servidor; aqui só se abre e fecha.
import { ChevronRight } from "lucide-react";
import { useLayoutEffect, useRef, useState } from "react";

const botao = "flex min-h-11 items-center gap-1.5 text-left font-medium hover:underline";
const seta = (aberta: boolean) => <ChevronRight aria-hidden className={`size-4 shrink-0 text-muted-foreground transition-transform ${aberta ? "rotate-90" : ""}`} />;

/** Linha da tabela (computador): nome que abre/fecha + demais células + linha de parcelas. */
export function LinhaVenda({ id, nome, colunas, detalhe, children }: { id: number; nome: string; colunas: number; detalhe: React.ReactNode; children: React.ReactNode }) {
  const [aberta, setAberta] = useState(false);
  const td = "border-b px-3 py-1.5 whitespace-nowrap transition-colors group-hover:bg-accent first:pl-2";
  return (
    <>
      <tr className="group" data-venda={id} data-aberta={aberta || undefined}>
        <td className={`${td} sticky left-0 z-[1] bg-card`}>
          <button type="button" className={botao} onClick={() => setAberta((a) => !a)} aria-expanded={aberta} aria-controls={`parcelas-${id}`}>
            {seta(aberta)}
            {nome}
          </button>
        </td>
        {children}
      </tr>
      {aberta && (
        <tr id={`parcelas-${id}`} data-parcelas-da-venda={id}>
          <td colSpan={colunas} className="border-b bg-muted/40 p-0">
            <LarguraVisivel>{detalhe}</LarguraVisivel>
          </td>
        </tr>
      )}
    </>
  );
}

/** Cartão (celular): mesmo comportamento. */
export function CartaoVenda({ id, nome, cabecalho, detalhe, children }: { id: number; nome: string; cabecalho: React.ReactNode; detalhe: React.ReactNode; children: React.ReactNode }) {
  const [aberta, setAberta] = useState(false);
  return (
    <li className="rounded-xl border bg-card shadow-xs" data-venda={id}>
      <div className="p-4">
        <button type="button" className={botao} onClick={() => setAberta((a) => !a)} aria-expanded={aberta}>
          {seta(aberta)}
          {nome}
        </button>
        {cabecalho}
        {children}
      </div>
      {aberta && <div className="border-t bg-muted/40 p-2">{detalhe}</div>}
    </li>
  );
}

/**
 * A tabela de vendas é mais larga que a tela; o bloco de parcelas fica preso
 * à esquerda com a largura da área visível, para os botões não sumirem.
 */
function LarguraVisivel({ children }: { children: React.ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const [largura, setLargura] = useState<number | undefined>(undefined);
  useLayoutEffect(() => {
    const rolagem = ref.current?.closest<HTMLElement>("[data-rolagem]");
    if (!rolagem) return;
    const medir = () => setLargura(rolagem.clientWidth);
    medir();
    const o = new ResizeObserver(medir);
    o.observe(rolagem);
    return () => o.disconnect();
  }, []);
  return (
    <div ref={ref} className="sticky left-0" style={{ width: largura }}>
      {children}
    </div>
  );
}

/**
 * Área da tabela (computador) com altura para LINHAS_VISIVEIS vendas; da
 * oitava em diante, rola dentro dela, com o cabeçalho fixo (pedido de
 * 11/12/2026). As parcelas abertas rolam junto, sem mudar a altura.
 */
export const LINHAS_VISIVEIS = 7;
export function RolagemLimitada({ className, children }: { className?: string; children: React.ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const [altura, setAltura] = useState<number | undefined>(undefined);
  useLayoutEffect(() => {
    const area = ref.current;
    if (!area) return;
    const medir = () => {
      const cabecalho = area.querySelector("thead")?.getBoundingClientRect().height ?? 0;
      const vendas = [...area.querySelectorAll<HTMLElement>("tbody tr[data-venda]")];
      if (vendas.length <= LINHAS_VISIVEIS) return setAltura(undefined);
      const linhas = vendas.slice(0, LINHAS_VISIVEIS).reduce((s, tr) => s + tr.getBoundingClientRect().height, 0);
      setAltura(Math.ceil(cabecalho + linhas) + 2); // + bordas da caixa
    };
    medir();
    const o = new ResizeObserver(medir);
    o.observe(area);
    const tabela = area.querySelector("table");
    if (tabela) o.observe(tabela); // troca de página/filtro muda as linhas
    return () => o.disconnect();
  }, []);
  return (
    <div ref={ref} data-rolagem className={className} style={{ maxHeight: altura }}>
      {children}
    </div>
  );
}
