"use client";

import { CheckCircle2, ChevronDown, Circle, GraduationCap } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition, type ReactNode } from "react";
import { toast } from "sonner";
import { ConfirmarCancelamento } from "@/components/cadastro/confirmacoes";
import { SituacaoTexto } from "@/components/estrutura/linha-do-tempo";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  cancelarFase,
  cancelarRegistroFase,
  corrigirInicioFase,
  marcarItemFase,
  registrarAjuste,
  registrarAvaliacao,
  registrarEntregaFase,
  salvarObservacoesFase,
  type ItemFase,
} from "./acoes";
import type { FaseVisao, FasesVisao } from "./situacao";

type Resultado = { ok: true } | { ok: false; erro: string; campos?: Partial<Record<string, string>> };

type Janela =
  | { tipo: "item"; fase: FaseVisao; item: FaseVisao["itens"][number] }
  | { tipo: "entrega" | "corrigir" | "ajuste" | "avaliacao" | "observacoes" | "cancelar"; fase: FaseVisao }
  | { tipo: "cancelar_registro"; registro: "ajuste" | "avaliacao"; id: number; descricao: string };

type Props = {
  visao: FasesVisao;
  podeEditar: boolean; // permissão + contrato ativo e não cancelado
  incluiCall: boolean;
};

// Fases de treino na ficha do contrato (RN-45 a RN-58, seção 18).
export function FasesContrato({ visao, podeEditar, incluiCall }: Props) {
  const [janela, setJanela] = useState<Janela | null>(null);
  const fechar = () => setJanela(null);
  const [atual, ...anteriores] = visao.fases;
  const a = visao.avaliacoes;

  return (
    <section aria-labelledby="fases" className="flex flex-col gap-4 rounded-xl border bg-card shadow-xs p-4">
      <div>
        <h2 id="fases" className="text-sm font-semibold">Fases de treino</h2>
        <p className="mt-1 text-sm">
          Vigência de <span className="tabular-nums">{visao.vigenciaInicio}</span> a <span className="tabular-nums">{visao.vigenciaFim}</span>
          {atual && (
            <>
              {" "}· Fase {atual.numero} de {visao.fasesPrevistas} previstas
            </>
          )}
        </p>
        {/* Alerta de 10/12/2026: a vigência é fixa (RN-04); com atraso nas trocas,
            nem todas as fases do plano cabem até o fim. */}
        {atual && !atual.vigenciaEncerrada && visao.fasesPrevistas < visao.fasesDoPlano && (
          <p role="status" id="alerta-fases" className="mt-2 rounded-lg border border-status-semana7/40 bg-status-semana7/10 px-3 py-2 text-sm text-status-semana7">
            No ritmo atual, fará {visao.fasesPrevistas} das {visao.fasesDoPlano} fases do plano até o fim da vigência ({visao.vigenciaFim}).
          </p>
        )}
        {a.incluidas > 0 && (
          <p id="saldo-avaliacoes" className="mt-1 text-sm text-muted-foreground">
            Avaliações posturais: restam {Math.max(0, a.saldo)} de {a.incluidas}
            {a.onboarding && ` (a 1ª foi no onboarding, em ${a.onboarding})`}
            {a.saldo < 0 && ` · ${-a.saldo} além do saldo`}.
          </p>
        )}
      </div>

      {atual && (
        <DetalheFase fase={atual} podeEditar={podeEditar} destaque abrir={(tipo) => setJanela({ tipo, fase: atual })}
          abrirItem={(item) => setJanela({ tipo: "item", fase: atual, item })} aoCancelarRegistro={(r) => setJanela({ tipo: "cancelar_registro", ...r })} />
      )}

      {anteriores.length > 0 && (
        <div className="flex flex-col gap-2">
          <h3 className="text-xs font-semibold tracking-wide text-texto-terciario uppercase">Fases anteriores</h3>
          <ol className="flex flex-col gap-2">
            {anteriores.map((f) => (
              <li key={f.id}>
                <details className="group rounded-lg border">
                  <summary className="flex min-h-11 cursor-pointer list-none flex-wrap items-center gap-2 px-3 py-2 [&::-webkit-details-marker]:hidden">
                    <span className="font-medium">Fase {f.numero}</span>
                    <span className="text-sm tabular-nums text-muted-foreground">
                      {f.inicio} → {f.entrega}
                    </span>
                    <SituacaoTexto cor={f.cor}>{f.resumo}</SituacaoTexto>
                    <ChevronDown className="ml-auto size-4 text-texto-terciario transition-transform group-open:rotate-180" aria-hidden />
                  </summary>
                  <div className="border-t p-3">
                    <DetalheFase fase={f} podeEditar={podeEditar} abrir={(tipo) => setJanela({ tipo, fase: f })}
                      abrirItem={(item) => setJanela({ tipo: "item", fase: f, item })} aoCancelarRegistro={(r) => setJanela({ tipo: "cancelar_registro", ...r })} />
                  </div>
                </details>
              </li>
            ))}
          </ol>
        </div>
      )}

      {visao.previsao.length > 0 && (
        <details className="group rounded-lg border">
          <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 px-3 py-2 text-sm [&::-webkit-details-marker]:hidden">
            Previsão original × realizada
            <ChevronDown className="ml-auto size-4 text-texto-terciario transition-transform group-open:rotate-180" aria-hidden />
          </summary>
          <div className="border-t p-3">
            <p className="mb-2 text-xs text-texto-terciario">
              A previsão original foi gravada na entrega do 1º treino e não muda: serve ao contrato. A diferença mostra a pontualidade.
            </p>
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-muted-foreground">
                  <th className="py-1 font-normal">Fase</th>
                  <th className="py-1 font-normal">Original</th>
                  <th className="py-1 font-normal">Realizada</th>
                  <th className="py-1 text-right font-normal">Diferença</th>
                </tr>
              </thead>
              <tbody className="tabular-nums">
                {visao.previsao.map((p) => (
                  <tr key={p.numero} className="border-t">
                    <td className="py-1.5">{p.numero}</td>
                    <td className="py-1.5">{p.original}</td>
                    <td className="py-1.5">{p.real ?? "—"}</td>
                    <td className="py-1.5 text-right">
                      <Desvio dias={p.desvio} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </details>
      )}

      {janela?.tipo === "item" && <JanelaItem fase={janela.fase} item={janela.item} aoFechar={fechar} />}
      {janela?.tipo === "entrega" && <JanelaEntrega fase={janela.fase} incluiCall={incluiCall} aoFechar={fechar} />}
      {janela?.tipo === "corrigir" && <JanelaCorrigir fase={janela.fase} aoFechar={fechar} />}
      {janela?.tipo === "ajuste" && <JanelaAjuste fase={janela.fase} aoFechar={fechar} />}
      {janela?.tipo === "avaliacao" && <JanelaAvaliacao fase={janela.fase} saldo={a.saldo} aoFechar={fechar} />}
      {janela?.tipo === "observacoes" && <JanelaObservacoes fase={janela.fase} aoFechar={fechar} />}
      {janela?.tipo === "cancelar" && <JanelaCancelarFase fase={janela.fase} aoFechar={fechar} />}
      {janela?.tipo === "cancelar_registro" && (
        <JanelaCancelarRegistro registro={janela.registro} id={janela.id} descricao={janela.descricao} aoFechar={fechar} />
      )}
    </section>
  );
}

function Desvio({ dias }: { dias: number | null }) {
  if (dias === null) return <span className="text-texto-terciario">—</span>;
  if (dias === 0) return <span className="text-muted-foreground">no previsto</span>;
  return <span className={dias > 0 ? "text-status-atrasada" : "text-status-entregue"}>{dias > 0 ? `+${dias}` : dias} {Math.abs(dias) === 1 ? "dia" : "dias"}</span>;
}

type TipoJanelaFase = "entrega" | "corrigir" | "ajuste" | "avaliacao" | "observacoes" | "cancelar";

function DetalheFase({
  fase,
  podeEditar,
  destaque = false,
  abrir,
  abrirItem,
  aoCancelarRegistro,
}: {
  fase: FaseVisao;
  podeEditar: boolean;
  destaque?: boolean;
  abrir: (tipo: TipoJanelaFase) => void;
  abrirItem: (item: FaseVisao["itens"][number]) => void;
  aoCancelarRegistro: (r: { registro: "ajuste" | "avaliacao"; id: number; descricao: string }) => void;
}) {
  const aberta = fase.aberta;
  // Fotos, anamnese e montagem são da troca: só na fase aberta que terá próxima troca.
  const itemEditavel = (item: ItemFase) => podeEditar && (item === "dieta" || (aberta && !fase.ultima));
  // Na fase aberta, fotos/anamnese/montagem estão nas etapas; aqui fica a dieta.
  const itensVisiveis = fase.itens.filter((i) => (aberta && !fase.ultima ? i.item === "dieta" : i.item === "dieta" || i.data));

  return (
    <div className={destaque ? "flex flex-col gap-3 rounded-lg border border-primary/40 p-3" : "flex flex-col gap-3"} data-fase={fase.numero}>
      {destaque && (
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <h3 className="font-semibold">Fase {fase.numero} — atual</h3>
            <p className="mt-1" id="situacao-fase">
              <SituacaoTexto cor={fase.cor}>{fase.vigenciaEncerrada ? fase.resumo : `Ativa · ${fase.resumo}`}</SituacaoTexto>
            </p>
          </div>
        </div>
      )}

      <dl className="grid grid-cols-2 gap-x-4 gap-y-2 text-sm sm:grid-cols-4">
        <Dado rotulo="Início">{fase.inicio}</Dado>
        {aberta ? (
          <>
            {!fase.ultima && <Dado rotulo="Semana 7 a partir de">{fase.semana7}</Dado>}
            {!fase.ultima && <Dado rotulo="Próxima troca (recalculada)">{fase.trocaPrevista}</Dado>}
          </>
        ) : (
          <Dado rotulo="Entregue em">{fase.entrega}</Dado>
        )}
        {fase.originalProximaTroca && !fase.ultima && (
          <Dado rotulo="Troca na previsão original">
            {fase.originalProximaTroca} <Desvio dias={fase.desvio} />
          </Dado>
        )}
        {fase.call && <Dado rotulo="Call de entrega">{fase.call}</Dado>}
      </dl>

      {aberta && !fase.ultima && <EtapasTroca fase={fase} podeEditar={podeEditar} abrir={abrir} abrirItem={abrirItem} />}
      {aberta && fase.ultima && (
        <p className="rounded-lg border px-3 py-2 text-sm text-muted-foreground">
          Última fase da vigência: não há próxima troca. É o momento do contato de renovação.
        </p>
      )}

      {itensVisiveis.length > 0 && (
        <ul className="flex flex-col divide-y rounded-lg border">
          {itensVisiveis.map((i) => (
            <li key={i.item} className="flex min-h-11 flex-wrap items-center justify-between gap-2 px-3 py-2">
              <span className="flex items-center gap-2 text-sm">
                {i.data ? <CheckCircle2 className="size-5 shrink-0 text-status-entregue" aria-hidden /> : <Circle className="size-5 shrink-0 text-texto-terciario" aria-hidden />}
                {i.rotulo}
              </span>
              <span className="flex items-center gap-2">
                <span className="text-sm tabular-nums text-muted-foreground" data-item={i.item}>
                  {i.data ?? "Pendente"}
                </span>
                {itemEditavel(i.item) && (
                  <Button variant="outline" size="sm" className="min-h-11" onClick={() => abrirItem(i)} aria-label={`${i.data ? "Alterar" : "Marcar"} ${i.rotulo} da Fase ${fase.numero}`}>
                    {i.data ? "Alterar" : "Marcar"}
                  </Button>
                )}
              </span>
            </li>
          ))}
        </ul>
      )}

      {fase.ajustes.length > 0 && (
        <Registros titulo="Ajustes (não mudam a próxima troca)">
          {fase.ajustes.map((r) => (
            <Registro key={r.id} data={r.data} texto={r.descricao} podeCancelar={podeEditar} aoCancelar={() => aoCancelarRegistro({ registro: "ajuste", id: r.id, descricao: `Ajuste de ${r.data}: ${r.descricao}` })} />
          ))}
        </Registros>
      )}
      {fase.avaliacoes.length > 0 && (
        <Registros titulo="Avaliações posturais">
          {fase.avaliacoes.map((r) => (
            <Registro
              key={r.id}
              data={r.data}
              texto={r.alemDoSaldo ? `Além do saldo: ${r.justificativa}` : "Dentro do saldo do plano"}
              podeCancelar={podeEditar}
              aoCancelar={() => aoCancelarRegistro({ registro: "avaliacao", id: r.id, descricao: `Avaliação postural de ${r.data}` })}
            />
          ))}
        </Registros>
      )}
      {fase.observacoes && <p className="rounded-md bg-muted px-3 py-2 text-sm whitespace-pre-wrap">{fase.observacoes}</p>}

      {podeEditar && (
        <div className="flex flex-wrap gap-2">
          {aberta && (
            <Button variant="outline" onClick={() => abrir("ajuste")}>
              Registrar ajuste
            </Button>
          )}
          <Button variant="outline" onClick={() => abrir("avaliacao")}>
            Avaliação postural
          </Button>
          <Button variant="outline" onClick={() => abrir("observacoes")}>
            Observações
          </Button>
          <Button variant="outline" onClick={() => abrir("corrigir")}>
            {fase.numero === 1 ? "Corrigir data do 1º treino" : "Corrigir data de início"}
          </Button>
        </div>
      )}
      {podeEditar && aberta && (
        <div className="border-t pt-3">
          <Button variant="ghost" className="text-destructive" onClick={() => abrir("cancelar")}>
            Cancelar Fase {fase.numero} (lançada por engano)
          </Button>
        </div>
      )}
    </div>
  );
}

function Dado({ rotulo, children }: { rotulo: string; children: ReactNode }) {
  return (
    <div>
      <dt className="text-xs text-muted-foreground">{rotulo}</dt>
      <dd className="tabular-nums">{children}</dd>
    </div>
  );
}

function Registros({ titulo, children }: { titulo: string; children: ReactNode }) {
  return (
    <div>
      <h4 className="mb-1 text-xs text-muted-foreground">{titulo}</h4>
      <ul className="flex flex-col divide-y rounded-lg border">{children}</ul>
    </div>
  );
}

function Registro({ data, texto, podeCancelar, aoCancelar }: { data: string; texto: string; podeCancelar: boolean; aoCancelar: () => void }) {
  return (
    <li className="flex min-h-11 items-center gap-3 px-3 py-2 text-sm">
      <span className="shrink-0 tabular-nums text-muted-foreground">{data}</span>
      <span className="min-w-0 flex-1 break-words">{texto}</span>
      {podeCancelar && (
        <Button variant="ghost" size="sm" className="min-h-11 text-destructive" onClick={aoCancelar}>
          Cancelar
        </Button>
      )}
    </li>
  );
}

// ---------------------------------------------------------------------------
// Janelas
// ---------------------------------------------------------------------------

function useEnvio(sucesso: string, aoFechar: () => void) {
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
      aoFechar();
      router.refresh();
    });
  return { erros, erroGeral, enviando, enviar };
}

function JanelaBase({ titulo, descricao, aoFechar, children }: { titulo: string; descricao: string; aoFechar: () => void; children: ReactNode }) {
  return (
    <Dialog open onOpenChange={(aberto) => !aberto && aoFechar()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{titulo}</DialogTitle>
          <DialogDescription>{descricao}</DialogDescription>
        </DialogHeader>
        {children}
      </DialogContent>
    </Dialog>
  );
}

function Campo({ id, rotulo, erro, dica, children }: { id: string; rotulo: string; erro?: string; dica?: string; children: ReactNode }) {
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

function Rodape({ aoFechar, enviando, confirmar, rotulo, erroGeral, extra }: { aoFechar: () => void; enviando: boolean; confirmar: () => void; rotulo: string; erroGeral: string | null; extra?: ReactNode }) {
  return (
    <>
      {erroGeral && (
        <p role="alert" className="text-sm text-destructive">
          {erroGeral}
        </p>
      )}
      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <Button variant="outline" onClick={aoFechar} disabled={enviando}>
          Voltar
        </Button>
        {extra}
        <Button onClick={confirmar} disabled={enviando}>
          {enviando ? "Salvando…" : rotulo}
        </Button>
      </div>
    </>
  );
}

const ajudaData = (erro: string | undefined, id: string) => ({ "aria-invalid": Boolean(erro), "aria-describedby": erro ? `${id}-erro` : undefined });

function JanelaItem({ fase, item, aoFechar }: { fase: FaseVisao; item: FaseVisao["itens"][number]; aoFechar: () => void }) {
  const [data, setData] = useState(item.dataIso ?? fase.limiteIso);
  const { erros, erroGeral, enviando, enviar } = useEnvio(item.dataIso ? "Registro atualizado." : "Registrado.", aoFechar);
  const salvar = (valor: string | null) => enviar(() => marcarItemFase(fase.id, item.item, valor));
  return (
    <JanelaBase titulo={`${item.rotulo} — Fase ${fase.numero}`} descricao={item.item === "dieta" ? "Só o registro do envio: a nutricionista não acessa o sistema." : "Data em que aconteceu."} aoFechar={aoFechar}>
      <Campo id="data-item" rotulo="Data" erro={erros.data}>
        <Input id="data-item" type="date" value={data} min={fase.inicioIso} max={fase.limiteIso} onChange={(e) => setData(e.target.value)} {...ajudaData(erros.data, "data-item")} />
      </Campo>
      <Rodape
        aoFechar={aoFechar}
        enviando={enviando}
        confirmar={() => salvar(data)}
        rotulo="Salvar"
        erroGeral={erroGeral}
        extra={
          item.dataIso && (
            <Button variant="outline" onClick={() => salvar(null)} disabled={enviando}>
              Desmarcar
            </Button>
          )
        }
      />
    </JanelaBase>
  );
}

function JanelaEntrega({ fase, incluiCall, aoFechar }: { fase: FaseVisao; incluiCall: boolean; aoFechar: () => void }) {
  const [dataEntrega, setDataEntrega] = useState(fase.limiteIso);
  const [dataCall, setDataCall] = useState("");
  const { erros, erroGeral, enviando, enviar } = useEnvio(`Fase ${fase.numero} entregue: Fase ${fase.numero + 1} aberta.`, aoFechar);
  const pendentes = fase.itens.filter((i) => (i.item === "fotos" || i.item === "anamnese") && !i.data).map((i) => i.rotulo);
  return (
    <JanelaBase
      titulo={`Entrega da Fase ${fase.numero + 1}`}
      descricao={`Fecha a Fase ${fase.numero} e abre a Fase ${fase.numero + 1} com dia zero na data da entrega.`}
      aoFechar={aoFechar}
    >
      {pendentes.length > 0 && (
        <div role="status" className="rounded-lg border border-status-semana7/40 bg-status-semana7/10 px-3 py-2 text-sm text-status-semana7">
          Ainda não registrado: {pendentes.join(" e ")}. A entrega pode ser registrada mesmo assim.
        </div>
      )}
      <Campo id="data_entrega" rotulo="Data da entrega" erro={erros.data_entrega} dica="A contagem da próxima troca parte desta data, nunca da prevista.">
        <Input id="data_entrega" type="date" value={dataEntrega} min={fase.inicioIso} max={fase.limiteIso} onChange={(e) => setDataEntrega(e.target.value)} {...ajudaData(erros.data_entrega, "data_entrega")} />
      </Campo>
      {incluiCall && (
        <Campo id="data_call" rotulo="Data da call de entrega (opcional)" erro={erros.data_call} dica="O plano inclui call de entrega.">
          <Input id="data_call" type="date" value={dataCall} max={fase.limiteIso} onChange={(e) => setDataCall(e.target.value)} {...ajudaData(erros.data_call, "data_call")} />
        </Campo>
      )}
      <Rodape
        aoFechar={aoFechar}
        enviando={enviando}
        confirmar={() => enviar(() => registrarEntregaFase(fase.id, { data_entrega: dataEntrega, data_call: dataCall }))}
        rotulo="Confirmar entrega"
        erroGeral={erroGeral}
      />
    </JanelaBase>
  );
}

function JanelaCorrigir({ fase, aoFechar }: { fase: FaseVisao; aoFechar: () => void }) {
  const [data, setData] = useState(fase.inicioIso);
  const [justificativa, setJustificativa] = useState("");
  const { erros, erroGeral, enviando, enviar } = useEnvio("Data corrigida.", aoFechar);
  const primeira = fase.numero === 1;
  return (
    <JanelaBase
      titulo={primeira ? "Corrigir data do 1º treino" : `Corrigir início da Fase ${fase.numero}`}
      descricao={
        primeira
          ? "Muda o início da vigência e da Fase 1. A previsão original é refeita; a anterior fica guardada como cancelada."
          : `É a data de entrega da Fase ${fase.numero - 1}. As datas seguintes são recalculadas.`
      }
      aoFechar={aoFechar}
    >
      <Campo id="data-correcao" rotulo="Data correta" erro={erros.data}>
        <Input id="data-correcao" type="date" value={data} max={fase.limiteIso} onChange={(e) => setData(e.target.value)} {...ajudaData(erros.data, "data-correcao")} />
      </Campo>
      <Campo id="justificativa-correcao" rotulo="Justificativa" erro={erros.justificativa} dica="Obrigatória: fica no histórico.">
        <Textarea id="justificativa-correcao" value={justificativa} onChange={(e) => setJustificativa(e.target.value)} {...ajudaData(erros.justificativa, "justificativa-correcao")} />
      </Campo>
      <Rodape aoFechar={aoFechar} enviando={enviando} confirmar={() => enviar(() => corrigirInicioFase(fase.id, { data, justificativa }))} rotulo="Corrigir" erroGeral={erroGeral} />
    </JanelaBase>
  );
}

function JanelaAjuste({ fase, aoFechar }: { fase: FaseVisao; aoFechar: () => void }) {
  const [data, setData] = useState(fase.limiteIso);
  const [descricao, setDescricao] = useState("");
  const { erros, erroGeral, enviando, enviar } = useEnvio("Ajuste registrado.", aoFechar);
  return (
    <JanelaBase titulo={`Ajuste na Fase ${fase.numero}`} descricao="Ajuste de treino no meio do ciclo. Não reinicia a contagem nem muda a próxima troca." aoFechar={aoFechar}>
      <Campo id="data-ajuste" rotulo="Data" erro={erros.data}>
        <Input id="data-ajuste" type="date" value={data} min={fase.inicioIso} max={fase.limiteIso} onChange={(e) => setData(e.target.value)} {...ajudaData(erros.data, "data-ajuste")} />
      </Campo>
      <Campo id="descricao-ajuste" rotulo="O que foi ajustado" erro={erros.descricao}>
        <Textarea id="descricao-ajuste" value={descricao} onChange={(e) => setDescricao(e.target.value)} {...ajudaData(erros.descricao, "descricao-ajuste")} />
      </Campo>
      <Rodape aoFechar={aoFechar} enviando={enviando} confirmar={() => enviar(() => registrarAjuste(fase.id, { data, descricao }))} rotulo="Registrar" erroGeral={erroGeral} />
    </JanelaBase>
  );
}

function JanelaAvaliacao({ fase, saldo, aoFechar }: { fase: FaseVisao; saldo: number; aoFechar: () => void }) {
  const [data, setData] = useState(fase.limiteIso);
  const [justificativa, setJustificativa] = useState("");
  const { erros, erroGeral, enviando, enviar } = useEnvio("Avaliação postural registrada.", aoFechar);
  const esgotado = saldo <= 0;
  return (
    <JanelaBase
      titulo={`Avaliação postural — Fase ${fase.numero}`}
      descricao={esgotado ? "O saldo do plano está esgotado. Registre só com justificativa (cortesia negociada)." : `Desconta do saldo do plano (restam ${saldo}).`}
      aoFechar={aoFechar}
    >
      <Campo id="data-avaliacao" rotulo="Data" erro={erros.data}>
        <Input id="data-avaliacao" type="date" value={data} min={fase.inicioIso} max={fase.limiteIso} onChange={(e) => setData(e.target.value)} {...ajudaData(erros.data, "data-avaliacao")} />
      </Campo>
      {esgotado && (
        <Campo id="justificativa-avaliacao" rotulo="Justificativa" erro={erros.justificativa}>
          <Textarea id="justificativa-avaliacao" value={justificativa} onChange={(e) => setJustificativa(e.target.value)} {...ajudaData(erros.justificativa, "justificativa-avaliacao")} />
        </Campo>
      )}
      <Rodape aoFechar={aoFechar} enviando={enviando} confirmar={() => enviar(() => registrarAvaliacao(fase.id, { data, justificativa }))} rotulo="Registrar" erroGeral={erroGeral} />
    </JanelaBase>
  );
}

function JanelaObservacoes({ fase, aoFechar }: { fase: FaseVisao; aoFechar: () => void }) {
  const [texto, setTexto] = useState(fase.observacoes ?? "");
  const { erros, erroGeral, enviando, enviar } = useEnvio("Observações salvas.", aoFechar);
  return (
    <JanelaBase titulo={`Observações — Fase ${fase.numero}`} descricao="Anotações da fase. Toda alteração fica no histórico." aoFechar={aoFechar}>
      <Campo id="observacoes-fase" rotulo="Observações" erro={erros.observacoes}>
        <Textarea id="observacoes-fase" rows={5} value={texto} onChange={(e) => setTexto(e.target.value)} {...ajudaData(erros.observacoes, "observacoes-fase")} />
      </Campo>
      <Rodape aoFechar={aoFechar} enviando={enviando} confirmar={() => enviar(() => salvarObservacoesFase(fase.id, texto))} rotulo="Salvar" erroGeral={erroGeral} />
    </JanelaBase>
  );
}

function JanelaCancelarFase({ fase, aoFechar }: { fase: FaseVisao; aoFechar: () => void }) {
  const router = useRouter();
  return (
    <JanelaBase titulo={`Cancelar Fase ${fase.numero}`} descricao="Para fase lançada por engano. Nada é excluído: a fase fica no histórico como cancelada." aoFechar={aoFechar}>
      <ConfirmarCancelamento
        explicacao={
          fase.numero === 1
            ? "Desfaz a entrega do treino inicial: o contrato volta para Em onboarding e a previsão original é cancelada. Ajustes e avaliações desta fase são cancelados junto."
            : `A Fase ${fase.numero - 1} volta a ficar aberta. Ajustes e avaliações desta fase são cancelados junto.`
        }
        sucesso={`Fase ${fase.numero} cancelada.`}
        acao={(justificativa) => cancelarFase(fase.id, justificativa)}
        aoConcluir={() => {
          aoFechar();
          router.refresh();
        }}
        aoVoltar={aoFechar}
      />
    </JanelaBase>
  );
}

function JanelaCancelarRegistro({ registro, id, descricao, aoFechar }: { registro: "ajuste" | "avaliacao"; id: number; descricao: string; aoFechar: () => void }) {
  const router = useRouter();
  return (
    <JanelaBase titulo={registro === "ajuste" ? "Cancelar ajuste" : "Cancelar avaliação postural"} descricao={descricao} aoFechar={aoFechar}>
      <ConfirmarCancelamento
        explicacao={registro === "avaliacao" ? "O registro fica visível no histórico como cancelado e a avaliação volta ao saldo." : "O registro fica visível no histórico como cancelado."}
        sucesso="Registro cancelado."
        acao={(justificativa) => cancelarRegistroFase(registro, id, justificativa)}
        aoConcluir={() => {
          aoFechar();
          router.refresh();
        }}
        aoVoltar={aoFechar}
      />
    </JanelaBase>
  );
}

// Etapas da troca da fase aberta (Fluxo 3 do BRD): Semana 7 → fotos e
// anamnese (Material recebido, RN-53) → montagem → entrega (RN-49).
function EtapasTroca({
  fase,
  podeEditar,
  abrir,
  abrirItem,
}: {
  fase: FaseVisao;
  podeEditar: boolean;
  abrir: (tipo: TipoJanelaFase) => void;
  abrirItem: (item: FaseVisao["itens"][number]) => void;
}) {
  const item = (nome: ItemFase) => fase.itens.find((i) => i.item === nome)!;
  const etapas = [item("fotos"), item("anamnese"), item("montagem")];
  return (
    <div>
      <h4 className="mb-1 text-xs text-muted-foreground">Etapas da troca para a Fase {fase.numero + 1}</h4>
      <ol className="flex flex-col divide-y rounded-lg border" aria-label="Etapas da troca">
        <li className="flex min-h-11 flex-wrap items-center justify-between gap-2 px-3 py-2" data-etapa="semana7">
          <span className="flex items-center gap-2 text-sm">
            {fase.semana7Atingida ? <CheckCircle2 className="size-5 shrink-0 text-status-semana7" aria-hidden /> : <Circle className="size-5 shrink-0 text-texto-terciario" aria-hidden />}
            1. Semana 7 — aviso da troca
          </span>
          <span className="text-sm tabular-nums text-muted-foreground">{fase.semana7Atingida ? `desde ${fase.semana7}` : `a partir de ${fase.semana7}`}</span>
        </li>
        {etapas.map((i, n) => (
          <li key={i.item} className="flex min-h-11 flex-wrap items-center justify-between gap-2 px-3 py-2" data-etapa={i.item}>
            <span className="flex items-center gap-2 text-sm">
              {i.data ? <CheckCircle2 className="size-5 shrink-0 text-status-entregue" aria-hidden /> : <Circle className="size-5 shrink-0 text-texto-terciario" aria-hidden />}
              {n + 2}. {i.rotulo}
            </span>
            <span className="flex items-center gap-2">
              <span className="text-sm tabular-nums text-muted-foreground" data-item={i.item}>
                {i.data ?? "Pendente"}
              </span>
              {podeEditar && (
                <Button variant="outline" size="sm" className="min-h-11" onClick={() => abrirItem(i)} aria-label={`${i.data ? "Alterar" : "Marcar"} ${i.rotulo} da Fase ${fase.numero}`}>
                  {i.data ? "Alterar" : "Marcar"}
                </Button>
              )}
            </span>
          </li>
        ))}
        <li className="flex min-h-11 flex-wrap items-center justify-between gap-2 px-3 py-2" data-etapa="entrega">
          <span className="flex items-center gap-2 text-sm">
            <Circle className="size-5 shrink-0 text-texto-terciario" aria-hidden />
            5. Entrega do treino da Fase {fase.numero + 1}
          </span>
          <span className="flex flex-wrap items-center gap-2">
            <span className="text-sm tabular-nums text-muted-foreground">prevista {fase.trocaPrevista}</span>
            {podeEditar && (
              // No celular, a ação principal fica fixa no rodapé (30/11/2026).
              <span className="max-md:fixed max-md:inset-x-0 max-md:bottom-0 max-md:z-30 max-md:border-t max-md:bg-card/95 max-md:p-3 max-md:backdrop-blur max-md:[&>button]:w-full" data-acao-principal>
                <Button onClick={() => abrir("entrega")}>
                  <GraduationCap /> Registrar entrega
                </Button>
              </span>
            )}
          </span>
        </li>
      </ol>
    </div>
  );
}
