"use client";

import Decimal from "decimal.js";
import { cn } from "cn";
import { formatarDiaCalendario, formatarMoeda } from "@/lib/formatacao";
import { lerDiaCalendario } from "@/lib/regras/dia-calendario";
import { gerarParcelas, type ValorInformado } from "@/lib/regras/parcelas";
import { totalDaParte } from "./esquema";
import type { FormaOpcao, PlanoOpcao } from "./formulario-contrato";

type ParteDigitada = { forma_pagamento_id: string; valor: string; valor_informado: ValorInformado; quantidade_parcelas: string; data_primeiro_vencimento: string };

type Props = {
  plano: PlanoOpcao | undefined;
  /** Valor vendido já lido ("3200.00") ou null se vazio/inválido. */
  vendido: string | null;
  /** Total das partes (RN-25); null se alguma parte ainda não tem valor válido. */
  pago: Decimal | null;
  /** Pago − vendido; null se faltar dado. */
  diferenca: Decimal | null;
  partes: ParteDigitada[];
  formas: FormaOpcao[];
  className?: string;
};

const TRACO = "—";

// Resumo ao vivo da venda (RN-24, RN-25, RN-60 a RN-62). Só exibe: o que é
// gravado continua sendo o que o formulário envia.
export function ResumoVenda({ plano, vendido, pago, diferenca, partes, formas, className }: Props) {
  const ajuste = plano && vendido !== null ? new Decimal(vendido).minus(plano.valor_padrao) : null;

  return (
    <aside aria-label="Resumo da venda" className={cn("flex flex-col gap-4 rounded-xl border bg-muted/40 p-4 text-sm", className)}>
      <h2 className="text-sm font-semibold">Resumo da venda</h2>

      <dl className="flex flex-col gap-2">
        <Linha rotulo="Plano">{plano?.nome ?? TRACO}</Linha>
        <Linha rotulo="Valor vendido" destaque>
          {vendido !== null ? formatarMoeda(new Decimal(vendido)) : TRACO}
        </Linha>
        <Linha rotulo="Em relação ao padrão">
          {ajuste === null ? (
            TRACO
          ) : ajuste.isZero() ? (
            <span className="text-muted-foreground">Igual ao padrão</span>
          ) : (
            <span className="text-status-semana7">
              {ajuste.isNegative() ? "Desconto de " : "Acréscimo de "}
              {formatarMoeda(ajuste.abs())}
            </span>
          )}
        </Linha>
        <Linha rotulo="Total a pagar pelo aluno" destaque id="total-pago">
          {pago !== null ? formatarMoeda(pago) : TRACO}
        </Linha>
        <Linha rotulo="Pago × vendido">
          {diferenca === null ? (
            TRACO
          ) : diferenca.isZero() ? (
            <span className="text-muted-foreground">Igual ao valor vendido</span>
          ) : diferenca.isPositive() ? (
            <span>{formatarMoeda(diferenca)} acima (taxas ou juros repassados)</span>
          ) : (
            <span className="text-status-semana7">{formatarMoeda(diferenca.abs())} abaixo do valor vendido — confira</span>
          )}
        </Linha>
      </dl>

      <div className="flex flex-col gap-3 border-t pt-3">
        <h3 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Pagamento</h3>
        <ol className="flex flex-col gap-3">
          {partes.map((parte, i) => (
            <ResumoParte key={i} numero={i + 1} parte={parte} forma={formas.find((f) => String(f.id) === parte.forma_pagamento_id)} />
          ))}
        </ol>
      </div>
    </aside>
  );
}

function ResumoParte({ numero, parte, forma }: { numero: number; parte: ParteDigitada; forma: FormaOpcao | undefined }) {
  const valor = totalDaParte(parte);
  const textoQtd = parte.quantidade_parcelas.trim();
  const quantidade = /^\d+$/.test(textoQtd) && Number(textoQtd) >= 1 ? Number(textoQtd) : null;
  const primeiro = lerDiaCalendario(parte.data_primeiro_vencimento);

  // Mesma regra da geração real (RN-60 a RN-62): só calcula com tudo preenchido.
  const geradas =
    forma && valor !== null && quantidade !== null && primeiro
      ? gerarParcelas({ valor, quantidade, primeiroVencimento: primeiro, quitacaoNaOrigem: forma.quitacao_na_origem })
      : null;
  const primeira = geradas?.[0];
  const ultima = geradas?.[geradas.length - 1];
  const mensal = forma ? !forma.quitacao_na_origem : null;

  return (
    <li aria-label={`Resumo da parte ${numero}`} className="rounded-lg border bg-card p-3 shadow-xs">
      <p className="mb-2 flex flex-wrap items-baseline justify-between gap-x-2 font-medium">
        <span>Parte {numero}</span>
        <span className="tabular-nums">{valor !== null ? formatarMoeda(new Decimal(valor)) : TRACO}</span>
      </p>
      <dl className="flex flex-col gap-1.5">
        <Linha rotulo="Forma">{forma?.nome ?? TRACO}</Linha>
        <Linha rotulo="Parcelas">
          {quantidade === null ? TRACO : mensal === false && quantidade > 1 ? `${quantidade}× para o aluno` : `${quantidade}×`}
        </Linha>
        {mensal === false ? (
          <>
            <Linha rotulo="Entrada única">{primeira ? formatarMoeda(primeira.valor) : TRACO}</Linha>
            <Linha rotulo="Data">{primeira ? formatarDiaCalendario(primeira.vencimento) : TRACO}</Linha>
          </>
        ) : (
          <>
            <Linha rotulo="Valor da parcela">
              {primeira && ultima ? (
                <>
                  {formatarMoeda(primeira.valor)}
                  {!ultima.valor.equals(primeira.valor) && (
                    <span className="block text-xs text-texto-terciario">última: {formatarMoeda(ultima.valor)}</span>
                  )}
                </>
              ) : (
                TRACO
              )}
            </Linha>
            <Linha rotulo="1º vencimento">{primeira ? formatarDiaCalendario(primeira.vencimento) : TRACO}</Linha>
            <Linha rotulo="Último vencimento">{ultima ? formatarDiaCalendario(ultima.vencimento) : TRACO}</Linha>
            {mensal && (
              <Linha rotulo="Entra por mês">
                {primeira && geradas ? `≈ ${formatarMoeda(primeira.valor)}${geradas.length > 1 ? ` por ${geradas.length} meses` : ""}` : TRACO}
              </Linha>
            )}
          </>
        )}
      </dl>
      {mensal === false && (
        <p className="mt-2 text-xs text-texto-terciario">Quitação na origem: o valor inteiro entra de uma vez.</p>
      )}
    </li>
  );
}

function Linha({ rotulo, children, destaque, id }: { rotulo: string; children: React.ReactNode; destaque?: boolean; id?: string }) {
  return (
    <div className="flex items-baseline justify-between gap-3">
      <dt className="shrink-0 text-xs text-muted-foreground">{rotulo}</dt>
      <dd id={id} className={cn("min-w-0 text-right tabular-nums", destaque && "font-semibold")}>
        {children}
      </dd>
    </div>
  );
}
