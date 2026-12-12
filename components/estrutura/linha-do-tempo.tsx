// Linha do tempo das tabelas de acompanhamento (Trocas de treino e
// Onboarding, decisão de 30/11/2026): marcos ligados por um trilho e a
// bolinha de prazo antes do nome da aluna. A cor tem significado fixo:
// verde = feito/no prazo · âmbar = pendente · vermelho = atrasado · cinza = inativo.
import { Check } from "lucide-react";

export type TipoMarco = "feito" | "atual" | "proximo" | "futuro";
export type CorMarco = "neutro" | "atencao" | "critico" | "positivo";

const BORDA: Record<CorMarco, string> = {
  neutro: "border-muted-foreground",
  atencao: "border-status-semana7",
  critico: "border-status-atrasada",
  positivo: "border-status-entregue",
};

/** ✓ verde = feito · anel índigo = atual · anel colorido = próximo · círculo cinza = futuro. */
export function Marco({ tipo, cor = "neutro", pequeno = false }: { tipo: TipoMarco; cor?: CorMarco; pequeno?: boolean }) {
  const caixa = pequeno ? "size-4" : "size-5";
  return (
    <span className={`flex shrink-0 items-center justify-center ${caixa}`} aria-hidden>
      {tipo === "feito" ? (
        <span className={`flex items-center justify-center rounded-full bg-status-entregue text-white ${caixa}`}>
          <Check className={pequeno ? "size-2.5" : "size-3"} strokeWidth={3} />
        </span>
      ) : tipo === "atual" ? (
        <span className={`flex items-center justify-center rounded-full border-2 border-primary bg-card ${caixa}`}>
          <span className={`rounded-full bg-primary ${pequeno ? "size-1.5" : "size-2"}`} />
        </span>
      ) : tipo === "proximo" ? (
        <span className={`rounded-full border-2 bg-card ${BORDA[cor]} ${pequeno ? "size-3.5" : "size-4"}`} />
      ) : (
        <span className="size-3 rounded-full border-2 border-border bg-card" />
      )}
    </span>
  );
}

/** Marco com o trilho dos dois lados; o trecho fica verde quando liga dois marcos feitos. */
export function Trilho({ tipo, cor, primeira, ultima, esquerdaCheia, direitaCheia }: { tipo: TipoMarco; cor?: CorMarco; primeira: boolean; ultima: boolean; esquerdaCheia: boolean; direitaCheia: boolean }) {
  return (
    <div className="flex w-full items-center" aria-hidden>
      <span className={`h-0.5 flex-1 ${primeira ? "invisible" : esquerdaCheia ? "bg-status-entregue" : "bg-border"}`} />
      <Marco tipo={tipo} cor={cor} />
      <span className={`h-0.5 flex-1 ${ultima ? "invisible" : direitaCheia ? "bg-status-entregue" : "bg-border"}`} />
    </div>
  );
}

export type Prazo = "no_prazo" | "pendente" | "atrasado" | "inativo";

const COR_PRAZO: Record<Prazo, string> = {
  no_prazo: "bg-status-entregue",
  pendente: "bg-status-semana7",
  atrasado: "bg-status-atrasada",
  inativo: "bg-status-inativo",
};

/** Bolinha antes do nome: situação do prazo, com o detalhe na dica. */
export function BolinhaPrazo({ prazo, rotulo, detalhe }: { prazo: Prazo; rotulo: string; detalhe?: string }) {
  return (
    <>
      <span aria-hidden title={detalhe ? `${rotulo} — ${detalhe}` : rotulo} className={`size-2.5 shrink-0 rounded-full ${COR_PRAZO[prazo]}`} data-prazo={rotulo} />
      <span className="sr-only">{rotulo}:</span>
    </>
  );
}

/** Legenda da linha do tempo (computador). `rotulos` nomeia os marcos na tela que a usa. */
export function LegendaLinhaDoTempo({ prazos, marcos, semMargem = false }: { prazos: [no_prazo: string, pendente: string, atrasado: string]; marcos: Partial<Record<TipoMarco, string>>; semMargem?: boolean }) {
  const item = (marca: React.ReactNode, texto: string) => (
    <span key={texto} className="inline-flex items-center gap-1.5">
      {marca}
      {texto}
    </span>
  );
  return (
    <div className={`${semMargem ? "" : "mt-2"} hidden flex-wrap items-center gap-x-5 gap-y-1 text-xs text-muted-foreground lg:flex`}>
      {item(<span className={`size-2.5 rounded-full ${COR_PRAZO.no_prazo}`} aria-hidden />, prazos[0])}
      {item(<span className={`size-2.5 rounded-full ${COR_PRAZO.pendente}`} aria-hidden />, prazos[1])}
      {item(<span className={`size-2.5 rounded-full ${COR_PRAZO.atrasado}`} aria-hidden />, prazos[2])}
      <span className="h-3 w-px bg-border" aria-hidden />
      {(Object.entries(marcos) as [TipoMarco, string][]).map(([tipo, texto]) => item(<Marco tipo={tipo} cor="atencao" pequeno />, texto))}
    </div>
  );
}

export type CorSituacao = "neutro" | "atencao" | "critico" | "positivo" | "inativo" | "vazio";

const PONTO: Record<CorSituacao, string> = {
  neutro: "bg-primary",
  atencao: "bg-status-semana7",
  critico: "bg-status-atrasada",
  positivo: "bg-status-entregue",
  inativo: "bg-status-inativo",
  vazio: "border-2 border-border bg-transparent",
};

/** Situação em coluna de tabela: ponto colorido + rótulo (Status dos alunos, Etapa dos leads). */
export function PontoSituacao({ cor, children, titulo }: { cor: CorSituacao; children: React.ReactNode; titulo?: string }) {
  return (
    <span className={`inline-flex items-center gap-2 text-sm whitespace-nowrap ${cor === "inativo" || cor === "vazio" ? "text-muted-foreground" : ""}`} title={titulo}>
      <span aria-hidden className={`size-2 shrink-0 rounded-full ${PONTO[cor]}`} />
      {children}
    </span>
  );
}

/** Situação com frase longa (fichas): ponto colorido + texto que pode quebrar linha. */
export function SituacaoTexto({ cor, children, id }: { cor: CorSituacao; children: React.ReactNode; id?: string }) {
  return (
    <span id={id} className="inline-flex items-start gap-2 text-sm">
      <span aria-hidden className={`mt-1.5 size-2 shrink-0 rounded-full ${PONTO[cor]}`} />
      <span>{children}</span>
    </span>
  );
}
