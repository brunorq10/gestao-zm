"use client";

// Mostra só as N primeiras linhas de uma tabela; as demais ficam na barra de
// rolagem, com o cabeçalho fixo (pedido de 30/11/2026, lista de vendas).
// A altura é medida nas linhas reais, porque elas não têm todas a mesma
// altura (ex.: venda com duas formas de pagamento ocupa duas linhas).
import { useLayoutEffect, useRef, useState } from "react";

export function LimiteLinhas({ linhas, className, children, ...resto }: { linhas: number; className?: string; children: React.ReactNode } & Omit<React.ComponentProps<"div">, "ref" | "style">) {
  const caixa = useRef<HTMLDivElement>(null);
  const [altura, setAltura] = useState<number | undefined>(undefined);

  useLayoutEffect(() => {
    const el = caixa.current;
    if (!el) return;
    const medir = () => {
      const cabecalho = el.querySelector("thead")?.getBoundingClientRect().height ?? 0;
      // Rodapé (ex.: linha de total) fica fixo embaixo e entra na altura.
      const rodape = el.querySelector("tfoot")?.getBoundingClientRect().height ?? 0;
      const corpo = [...el.querySelectorAll("tbody > tr")].slice(0, linhas).reduce((s, tr) => s + tr.getBoundingClientRect().height, 0);
      const total = [...el.querySelectorAll("tbody > tr")].length;
      // Com até N linhas não há o que rolar: a caixa fica do tamanho da tabela.
      setAltura(total > linhas ? Math.ceil(cabecalho + corpo + rodape + 2) : undefined);
    };
    medir();
    const observador = new ResizeObserver(medir);
    observador.observe(el.querySelector("table") ?? el);
    return () => observador.disconnect();
  }, [linhas]);

  return (
    <div {...resto} ref={caixa} className={className} style={{ maxHeight: altura, overflowY: altura ? "auto" : undefined }}>
      {children}
    </div>
  );
}
