"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition, type ReactNode } from "react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { SelectNativo } from "@/components/ui/select-nativo";
import { Textarea } from "@/components/ui/textarea";
import { conferirLiquido, estornarRecebimento, registrarBaixa, registrarEstornoOperadora } from "./acoes";
import type { ParcelaVisao, RecebimentoVisao } from "./situacao";

type Resultado = { ok: true } | { ok: false; erro: string; campos?: Partial<Record<string, string>> };
type Forma = { id: number; nome: string };
type Vista = { tipo: "detalhe" } | { tipo: "baixa" } | { tipo: "estornar" | "conferir" | "operadora"; recebimento: RecebimentoVisao };

const ROTULO_TIPO: Record<RecebimentoVisao["tipo"], string> = { baixa: "Baixa", estorno: "Estorno", estorno_operadora: "Estorno da operadora" };

// Ações de uma parcela (RN-64 a RN-72). A janela abre no detalhe, com os
// lançamentos; baixa, estorno e conferência abrem na mesma janela.
export function AcoesParcela({ parcela, formas }: { parcela: ParcelaVisao; formas: Forma[] }) {
  const [vista, setVista] = useState<Vista | null>(null);
  const emAberto = parcela.estado !== "paga";
  return (
    <div className="flex shrink-0 gap-2 md:justify-end">
      {emAberto && (
        <Button className="flex-1 md:flex-none" onClick={() => setVista({ tipo: "baixa" })}>
          Registrar baixa
        </Button>
      )}
      <Button variant="outline" className="flex-1 md:flex-none" onClick={() => setVista({ tipo: "detalhe" })} aria-label={`Lançamentos da parcela de ${parcela.aluna}, ${parcela.rotulo}`}>
        Lançamentos{parcela.aConferir && " · conferir"}
      </Button>

      <Dialog open={vista !== null} onOpenChange={(aberto) => !aberto && setVista(null)}>
        <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>{parcela.aluna}</DialogTitle>
            <DialogDescription>
              {parcela.rotulo} · vence em {parcela.vencimento} · {parcela.valor}
            </DialogDescription>
          </DialogHeader>
          {vista?.tipo === "detalhe" && <Detalhe parcela={parcela} ir={setVista} fechar={() => setVista(null)} />}
          {vista?.tipo === "baixa" && <FormBaixa parcela={parcela} formas={formas} voltar={() => setVista({ tipo: "detalhe" })} fechar={() => setVista(null)} />}
          {vista?.tipo === "estornar" && <FormEstorno recebimento={vista.recebimento} voltar={() => setVista({ tipo: "detalhe" })} />}
          {vista?.tipo === "conferir" && <FormConferir recebimento={vista.recebimento} voltar={() => setVista({ tipo: "detalhe" })} />}
          {vista?.tipo === "operadora" && <FormOperadora recebimento={vista.recebimento} voltar={() => setVista({ tipo: "detalhe" })} />}
        </DialogContent>
      </Dialog>
    </div>
  );
}

function Detalhe({ parcela, ir, fechar }: { parcela: ParcelaVisao; ir: (v: Vista) => void; fechar: () => void }) {
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-2 text-sm">
        <Badge variant={parcela.cor} className="h-auto whitespace-normal py-1 text-left">
          {parcela.situacao}
        </Badge>
        <span className="text-muted-foreground">Saldo {parcela.saldo}</span>
      </div>
      {parcela.recebimentos.length === 0 ? (
        <p className="rounded-lg border px-3 py-4 text-center text-sm text-muted-foreground">Nenhum pagamento registrado nesta parcela.</p>
      ) : (
        <ol className="flex flex-col divide-y rounded-lg border" aria-label="Lançamentos">
          {parcela.recebimentos.map((r) => (
            <li key={r.id} className="flex flex-col gap-2 px-3 py-3 text-sm" data-recebimento={r.tipo}>
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <span className={r.tipo === "baixa" ? (r.estornado ? "font-medium line-through" : "font-medium") : "font-medium text-status-atrasada"}>
                  {ROTULO_TIPO[r.tipo]} · {r.data}
                </span>
                <span className="tabular-nums">{r.tipo === "baixa" ? r.valor : `− ${r.valor}`}</span>
              </div>
              <p className="text-muted-foreground">
                {r.forma}
                {r.encargos && ` · encargos ${r.encargos}`} · líquido{" "}
                {r.liquido ?? <span className="text-status-semana7">a conferir</span>} · {r.autor}
              </p>
              {r.observacao && <p className="text-muted-foreground">{r.observacao}</p>}
              {r.justificativa && <p className="rounded-md bg-muted px-2 py-1.5">{r.justificativa}</p>}
              {r.estornado && <p className="text-xs text-texto-terciario">Estornada (ver lançamento de estorno).</p>}
              {(r.podeConferir || r.podeEstornar) && (
                <div className="flex flex-wrap gap-2">
                  {r.podeConferir && (
                    <Button variant={r.liquido ? "outline" : "default"} size="sm" className="min-h-11" onClick={() => ir({ tipo: "conferir", recebimento: r })}>
                      {r.liquido ? "Alterar líquido" : "Conferir líquido"}
                    </Button>
                  )}
                  {r.podeEstornar && (
                    <Button variant="outline" size="sm" className="min-h-11" onClick={() => ir({ tipo: "estornar", recebimento: r })}>
                      Estornar (lançamento errado)
                    </Button>
                  )}
                  {r.podeEstornoOperadora && (
                    <Button variant="outline" size="sm" className="min-h-11" onClick={() => ir({ tipo: "operadora", recebimento: r })}>
                      Estorno da operadora
                    </Button>
                  )}
                </div>
              )}
            </li>
          ))}
        </ol>
      )}
      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <Button variant="outline" onClick={fechar}>
          Fechar
        </Button>
        {parcela.estado !== "paga" && <Button onClick={() => ir({ tipo: "baixa" })}>Registrar baixa</Button>}
      </div>
    </div>
  );
}

function useEnvio(sucesso: string, depois: () => void) {
  const router = useRouter();
  const [erros, setErros] = useState<Partial<Record<string, string>>>({});
  const [erroGeral, setErroGeral] = useState<string | null>(null);
  const [enviando, iniciar] = useTransition();
  const enviar = (acao: () => Promise<Resultado>) =>
    iniciar(async () => {
      setErros({});
      setErroGeral(null);
      const r = await acao();
      if (!r.ok) {
        setErros(r.campos ?? {});
        return setErroGeral(r.campos ? null : r.erro);
      }
      toast.success(sucesso);
      depois();
      router.refresh();
    });
  return { erros, erroGeral, enviando, enviar };
}

function Campo({ id, rotulo, erro, dica, children }: { id: string; rotulo: string; erro?: string; dica?: ReactNode; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-2">
      <Label htmlFor={id}>{rotulo}</Label>
      {children}
      {erro ? (
        <p id={`${id}-erro`} className="text-sm text-destructive">
          {erro}
        </p>
      ) : (
        dica && <p className="text-xs text-texto-terciario">{dica}</p>
      )}
    </div>
  );
}
const aria = (erro: string | undefined, id: string) => ({ "aria-invalid": Boolean(erro), "aria-describedby": erro ? `${id}-erro` : undefined });

function Rodape({ voltar, enviando, confirmar, rotulo, erroGeral, destrutiva = false }: { voltar: () => void; enviando: boolean; confirmar: () => void; rotulo: string; erroGeral: string | null; destrutiva?: boolean }) {
  return (
    <>
      {erroGeral && (
        <p role="alert" className="text-sm text-destructive">
          {erroGeral}
        </p>
      )}
      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <Button variant="outline" onClick={voltar} disabled={enviando}>
          Voltar
        </Button>
        <Button variant={destrutiva ? "destructive" : "default"} onClick={confirmar} disabled={enviando}>
          {enviando ? "Salvando…" : rotulo}
        </Button>
      </div>
    </>
  );
}

const hojeIso = () => new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(new Date());

function FormBaixa({ parcela, formas, voltar, fechar }: { parcela: ParcelaVisao; formas: Forma[]; voltar: () => void; fechar: () => void }) {
  const [data, setData] = useState(hojeIso);
  const [valor, setValor] = useState(parcela.saldoCampo);
  const [encargos, setEncargos] = useState("");
  const [liquido, setLiquido] = useState("");
  const [forma, setForma] = useState(String(formas.some((f) => f.id === parcela.formaPadraoId) ? parcela.formaPadraoId : ""));
  const [observacao, setObservacao] = useState("");
  const { erros, erroGeral, enviando, enviar } = useEnvio("Baixa registrada.", fechar);
  return (
    <div className="flex flex-col gap-4">
      <p className="text-sm text-muted-foreground">Saldo em aberto: {parcela.saldo}. Baixa parcial é permitida.</p>
      <div className="grid gap-4 sm:grid-cols-2">
        <Campo id="baixa-data" rotulo="Data do pagamento" erro={erros.data}>
          <Input id="baixa-data" type="date" value={data} max={hojeIso()} onChange={(e) => setData(e.target.value)} {...aria(erros.data, "baixa-data")} />
        </Campo>
        <Campo id="baixa-valor" rotulo="Valor pago (R$)" erro={erros.valor}>
          <Input id="baixa-valor" inputMode="decimal" value={valor} onChange={(e) => setValor(e.target.value)} {...aria(erros.valor, "baixa-valor")} />
        </Campo>
      </div>
      <Campo
        id="baixa-encargos"
        rotulo="Encargos cobrados (opcional)"
        erro={erros.encargos}
        dica={
          parcela.encargos ? (
            <>
              Sugerido: {parcela.encargos.total} (multa {parcela.encargos.multa} + juros {parcela.encargos.juros}).{" "}
              <button type="button" className="underline" onClick={() => setEncargos(parcela.encargos!.totalCampo)}>
                Usar sugerido
              </button>
            </>
          ) : (
            "Parcela sem atraso: normalmente sem encargos."
          )
        }
      >
        <Input id="baixa-encargos" inputMode="decimal" value={encargos} placeholder="0,00" onChange={(e) => setEncargos(e.target.value)} {...aria(erros.encargos, "baixa-encargos")} />
      </Campo>
      <div className="grid gap-4 sm:grid-cols-2">
        <Campo id="baixa-forma" rotulo="Forma" erro={erros.forma_pagamento_id}>
          <SelectNativo id="baixa-forma" value={forma} onChange={(e) => setForma(e.target.value)} {...aria(erros.forma_pagamento_id, "baixa-forma")}>
            <option value="">Escolha…</option>
            {formas.map((f) => (
              <option key={f.id} value={f.id}>
                {f.nome}
              </option>
            ))}
          </SelectNativo>
        </Campo>
        <Campo id="baixa-liquido" rotulo="Líquido na conta (R$)" erro={erros.liquido} dica="Depois das taxas.">
          <Input id="baixa-liquido" inputMode="decimal" value={liquido} onChange={(e) => setLiquido(e.target.value)} {...aria(erros.liquido, "baixa-liquido")} />
        </Campo>
      </div>
      <Campo id="baixa-observacao" rotulo="Observação (opcional)" erro={erros.observacao}>
        <Textarea id="baixa-observacao" rows={2} value={observacao} onChange={(e) => setObservacao(e.target.value)} />
      </Campo>
      <Rodape
        voltar={voltar}
        enviando={enviando}
        rotulo="Registrar baixa"
        erroGeral={erroGeral}
        confirmar={() => enviar(() => registrarBaixa(parcela.id, { data, valor, encargos, liquido, forma_pagamento_id: forma, observacao }))}
      />
    </div>
  );
}

function FormEstorno({ recebimento, voltar }: { recebimento: RecebimentoVisao; voltar: () => void }) {
  const [justificativa, setJustificativa] = useState("");
  const { erros, erroGeral, enviando, enviar } = useEnvio("Baixa estornada.", voltar);
  return (
    <div className="flex flex-col gap-4">
      <p className="text-sm text-muted-foreground">
        Estorna a baixa de {recebimento.data} ({recebimento.valor}) lançada por engano. Nada é excluído: o estorno é um lançamento novo e os dois ficam visíveis. A parcela volta a ter o saldo.
      </p>
      <Campo id="estorno-justificativa" rotulo="Justificativa" erro={erros.justificativa}>
        <Textarea id="estorno-justificativa" value={justificativa} onChange={(e) => setJustificativa(e.target.value)} />
      </Campo>
      <Rodape voltar={voltar} enviando={enviando} rotulo="Confirmar estorno" destrutiva erroGeral={erroGeral} confirmar={() => enviar(() => estornarRecebimento(recebimento.id, justificativa))} />
    </div>
  );
}

function FormConferir({ recebimento, voltar }: { recebimento: RecebimentoVisao; voltar: () => void }) {
  const [liquido, setLiquido] = useState(recebimento.liquidoCampo);
  const { erros, erroGeral, enviando, enviar } = useEnvio("Líquido registrado.", voltar);
  return (
    <div className="flex flex-col gap-4">
      <p className="text-sm text-muted-foreground">
        Baixa de {recebimento.data}, {recebimento.valor} em {recebimento.forma}. Informe o que entrou na conta depois das taxas.
      </p>
      <Campo id="conferir-liquido" rotulo="Líquido na conta (R$)" erro={erros.liquido}>
        <Input id="conferir-liquido" inputMode="decimal" value={liquido} onChange={(e) => setLiquido(e.target.value)} {...aria(erros.liquido, "conferir-liquido")} />
      </Campo>
      <Rodape voltar={voltar} enviando={enviando} rotulo="Salvar" erroGeral={erroGeral} confirmar={() => enviar(() => conferirLiquido(recebimento.id, liquido))} />
    </div>
  );
}

function FormOperadora({ recebimento, voltar }: { recebimento: RecebimentoVisao; voltar: () => void }) {
  const [data, setData] = useState(hojeIso);
  const [multa, setMulta] = useState("");
  const [vencimento, setVencimento] = useState(hojeIso);
  const [justificativa, setJustificativa] = useState("");
  const { erros, erroGeral, enviando, enviar } = useEnvio("Estorno registrado: cobrança gerada para o aluno.", voltar);
  return (
    <div className="flex flex-col gap-4">
      <p className="text-sm text-muted-foreground">
        A operadora devolveu ao aluno o pagamento de {recebimento.data} ({recebimento.valor}). O valor passa a ser devido pelo aluno, acrescido da multa informada (cláusula 12.2).
      </p>
      <div className="grid gap-4 sm:grid-cols-2">
        <Campo id="operadora-data" rotulo="Data do estorno" erro={erros.data}>
          <Input id="operadora-data" type="date" value={data} max={hojeIso()} onChange={(e) => setData(e.target.value)} {...aria(erros.data, "operadora-data")} />
        </Campo>
        <Campo id="operadora-vencimento" rotulo="Vencimento da cobrança" erro={erros.vencimento}>
          <Input id="operadora-vencimento" type="date" value={vencimento} onChange={(e) => setVencimento(e.target.value)} {...aria(erros.vencimento, "operadora-vencimento")} />
        </Campo>
      </div>
      <Campo id="operadora-multa" rotulo="Multa (R$, opcional)" erro={erros.multa}>
        <Input id="operadora-multa" inputMode="decimal" value={multa} placeholder="0,00" onChange={(e) => setMulta(e.target.value)} {...aria(erros.multa, "operadora-multa")} />
      </Campo>
      <Campo id="operadora-justificativa" rotulo="Justificativa" erro={erros.justificativa}>
        <Textarea id="operadora-justificativa" value={justificativa} onChange={(e) => setJustificativa(e.target.value)} {...aria(erros.justificativa, "operadora-justificativa")} />
      </Campo>
      <Rodape
        voltar={voltar}
        enviando={enviando}
        rotulo="Registrar estorno"
        destrutiva
        erroGeral={erroGeral}
        confirmar={() => enviar(() => registrarEstornoOperadora(recebimento.id, { data, multa, vencimento, justificativa }))}
      />
    </div>
  );
}
