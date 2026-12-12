"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition, type ReactNode } from "react";
import { toast } from "sonner";
import { ConfirmarCancelamento, ConfirmarReversao } from "@/components/cadastro/confirmacoes";
import { ITEM_MENU, MaisAcoes } from "@/components/estrutura/mais-acoes";
import { HistoricoRegistro } from "@/components/historico/historico-registro";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { SelectNativo } from "@/components/ui/select-nativo";
import { Textarea } from "@/components/ui/textarea";
import { agendarCall, cancelarLead, marcarNaoFechou, marcarPerdido, reabrirLead, registrarCall, registrarInteracao, reverterCancelamentoLead, type EntradaCall } from "./acoes";

export type Resultado = { ok: true } | { ok: false; erro: string; campos?: Partial<Record<string, string>> };
type Janela = "call" | "registrar_call" | "interacao" | "fechou" | "nao_fechou" | "perdido" | "reabrir" | "cancelar" | "reverter" | "historico" | null;
export type Etapa = "novo" | "call_agendada" | "call_realizada" | "follow_up" | "fechou" | "nao_fechou";

export type Motivo = { id: number; nome: string; exige_justificativa: boolean };
export type PlanoOferta = { id: number; nome: string; valor: string };
export type Opcao = { id: number; nome: string };
export type CallAtual = Omit<EntradaCall, "data"> & { data: string | null };
export const CALL_VAZIA: CallAtual = { data: null, plano_id: "", valor: "", temperatura: "", objecoes: [], anotacoes: "" };

type Props = {
  /** "passo": as ações da etapa (cartão Próximo passo); "menu": o ⋯ do topo. */
  parte: "passo" | "menu";
  leadId: number;
  nome: string;
  etapa: Etapa;
  cancelado: boolean;
  alunaVinculada: { id: number; nome: string } | null;
  alunas: Opcao[];
  motivos: Motivo[];
  motivoAtual: number | null;
  planos: PlanoOferta[];
  objecoes: Opcao[];
  /** Dados da call já registrada (para editar), com data null se ainda não houve. */
  call: CallAtual;
  /** No follow-up: próximo contato sugerido pela cadência (yyyy-MM-dd). */
  proximoSugerido: string | null;
  podeCadastrarAluna: boolean;
};

export const hojeIso = () => new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(new Date());

// Ações do funil (Fluxo 1, RN-14 a RN-19; ficha reorganizada em 11/12/2026).
export function AcoesLead(p: Props) {
  const [janela, setJanela] = useState<Janela>(null);
  const fechar = () => setJanela(null);
  const router = useRouter();
  const concluir = () => {
    fechar();
    router.refresh();
  };
  const botao = (j: Exclude<Janela, null>, rotulo: string, principal = false) => {
    const b = (
      <Button key={j} variant={principal ? "default" : "outline"} onClick={() => setJanela(j)}>
        {rotulo}
      </Button>
    );
    // No celular, a ação principal fica fixa no rodapé.
    return principal ? (
      <span key={j} className="max-md:fixed max-md:inset-x-0 max-md:bottom-0 max-md:z-30 max-md:border-t max-md:bg-card/95 max-md:p-3 max-md:backdrop-blur max-md:[&>button]:w-full" data-acao-principal>
        {b}
      </span>
    ) : (
      b
    );
  };
  const item = (j: Exclude<Janela, null>, rotulo: string, destrutivo = false) => (
    <button key={j} type="button" role="menuitem" className={`${ITEM_MENU}${destrutivo ? " text-destructive" : ""}`} onClick={() => setJanela(j)}>
      {rotulo}
    </button>
  );

  let conteudo: ReactNode;
  if (p.parte === "passo") {
    const e = p.etapa;
    conteudo = p.cancelado ? null : (
      <div className="flex flex-wrap gap-2">
        {e === "novo" && [botao("call", "Agendar call", true), botao("registrar_call", "Registrar call"), botao("fechou", "Ganho"), botao("nao_fechou", "Não fechou")]}
        {e === "call_agendada" && [botao("registrar_call", "Registrar call", true), botao("call", "Reagendar call"), botao("fechou", "Ganho"), botao("nao_fechou", "Não fechou")]}
        {e === "call_realizada" && [botao("fechou", "Ganho", true), botao("nao_fechou", "Não fechou"), botao("registrar_call", "Editar call")]}
        {e === "follow_up" && [botao("interacao", "Registrar contato", true), botao("fechou", "Ganho"), botao("call", "Agendar call"), botao("perdido", "Perdido")]}
        {e === "nao_fechou" && botao("reabrir", "Voltar ao follow-up", true)}
      </div>
    );
  } else {
    conteudo = (
      <MaisAcoes>
        {!p.cancelado && p.etapa !== "follow_up" && item("interacao", "Registrar contato")}
        {!p.cancelado && (
          <Link role="menuitem" href={`/comercial/${p.leadId}/editar`} className={ITEM_MENU}>
            Editar dados
          </Link>
        )}
        {item("historico", "Histórico")}
        {!p.cancelado && p.etapa !== "fechou" && item("cancelar", "Cancelar lead (lançado por engano)", true)}
        {p.cancelado && item("reverter", "Reverter cancelamento")}
      </MaisAcoes>
    );
  }

  return (
    <>
      {conteudo}
      <Dialog open={janela !== null} onOpenChange={(a) => !a && fechar()}>
        <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-md">
          {janela === "call" && <JanelaCall leadId={p.leadId} aoConcluir={concluir} aoVoltar={fechar} />}
          {janela === "registrar_call" && <JanelaRegistrarCall leadId={p.leadId} planos={p.planos} objecoes={p.objecoes} call={p.call} aoConcluir={concluir} aoVoltar={fechar} />}
          {janela === "interacao" && <JanelaInteracao leadId={p.leadId} proximoSugerido={p.proximoSugerido} aoConcluir={concluir} aoVoltar={fechar} />}
          {janela === "fechou" && <JanelaFechou leadId={p.leadId} alunaVinculada={p.alunaVinculada} alunas={p.alunas} podeCadastrarAluna={p.podeCadastrarAluna} aoVoltar={fechar} />}
          {janela === "nao_fechou" && <JanelaNaoFechou leadId={p.leadId} motivos={p.motivos} aoConcluir={concluir} aoVoltar={fechar} />}
          {janela === "perdido" && <JanelaPerdido leadId={p.leadId} motivos={p.motivos} motivoAtual={p.motivoAtual} aoConcluir={concluir} aoVoltar={fechar} />}
          {janela === "reabrir" && (
            <Cabecalho titulo="Voltar ao follow-up" descricao={p.nome}>
              <ConfirmarReversao
                explicacao="O lead volta ao follow-up, com contato para hoje; a perda fica no histórico, com esta justificativa."
                sucesso="Lead de volta ao follow-up."
                acao={(j) => reabrirLead(p.leadId, j)}
                aoConcluir={concluir}
                aoVoltar={fechar}
              />
            </Cabecalho>
          )}
          {janela === "cancelar" && (
            <Cabecalho titulo="Cancelar lead" descricao={p.nome}>
              <ConfirmarCancelamento
                explicacao="Para lead lançado por engano. Nada é excluído: ele fica no histórico como cancelado."
                sucesso="Lead cancelado."
                acao={(j) => cancelarLead(p.leadId, j)}
                aoConcluir={concluir}
                aoVoltar={fechar}
              />
            </Cabecalho>
          )}
          {janela === "reverter" && (
            <Cabecalho titulo="Reverter cancelamento" descricao={p.nome}>
              <ConfirmarReversao
                explicacao="O lead volta a valer; a justificativa fica no histórico."
                sucesso="Cancelamento revertido."
                acao={(j) => reverterCancelamentoLead(p.leadId, j)}
                aoConcluir={concluir}
                aoVoltar={fechar}
              />
            </Cabecalho>
          )}
          {janela === "historico" && (
            <Cabecalho titulo="Histórico do lead" descricao={p.nome}>
              <HistoricoRegistro tabela="leads" registroId={p.leadId} />
              <Button variant="outline" onClick={fechar}>
                Voltar
              </Button>
            </Cabecalho>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}

type Fluxo = { aoConcluir: () => void; aoVoltar: () => void };

export function JanelaNaoFechou({ leadId, motivos, ...f }: { leadId: number; motivos: Motivo[] } & Fluxo) {
  return (
    <JanelaMotivo
      titulo="Não fechou"
      descricao="Com o motivo, o lead vai para o follow-up: contatos em 3, 7, 15 e 30 dias e depois a cada 30."
      rotuloData="Data"
      sucesso="Lead no follow-up."
      motivos={motivos}
      motivoInicial=""
      acao={(e) => marcarNaoFechou(leadId, e)}
      {...f}
    />
  );
}

export function JanelaPerdido({ leadId, motivos, motivoAtual, ...f }: { leadId: number; motivos: Motivo[]; motivoAtual: number | null } & Fluxo) {
  return (
    <JanelaMotivo
      titulo="Perdido"
      descricao="O lead sai do funil sem fechar. Dá para voltar ao follow-up depois, com justificativa."
      rotuloData="Data"
      sucesso="Lead marcado como perdido."
      motivos={motivos}
      motivoInicial={motivoAtual ? String(motivoAtual) : ""}
      acao={(e) => marcarPerdido(leadId, e)}
      {...f}
    />
  );
}

export function Cabecalho({ titulo, descricao, children }: { titulo: string; descricao: string; children: ReactNode }) {
  return (
    <>
      <DialogHeader>
        <DialogTitle>{titulo}</DialogTitle>
        <DialogDescription>{descricao}</DialogDescription>
      </DialogHeader>
      {children}
    </>
  );
}

function useEnvio(sucesso: string, aoConcluir: () => void) {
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
      aoConcluir();
    });
  return { erros, erroGeral, enviando, enviar };
}

function Campo({ id, rotulo, erro, children }: { id: string; rotulo: string; erro?: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-2">
      <Label htmlFor={id}>{rotulo}</Label>
      {children}
      {erro && (
        <p id={`${id}-erro`} className="text-sm text-destructive">
          {erro}
        </p>
      )}
    </div>
  );
}
const aria = (erro: string | undefined, id: string) => ({ "aria-invalid": Boolean(erro), "aria-describedby": erro ? `${id}-erro` : undefined });

function Rodape({ aoVoltar, enviando, confirmar, rotulo, erroGeral }: { aoVoltar: () => void; enviando: boolean; confirmar: () => void; rotulo: string; erroGeral: string | null }) {
  return (
    <>
      {erroGeral && (
        <p role="alert" className="text-sm text-destructive">
          {erroGeral}
        </p>
      )}
      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <Button variant="outline" onClick={aoVoltar} disabled={enviando}>
          Voltar
        </Button>
        <Button onClick={confirmar} disabled={enviando}>
          {enviando ? "Salvando…" : rotulo}
        </Button>
      </div>
    </>
  );
}

export function JanelaCall({ leadId, aoConcluir, aoVoltar }: { leadId: number; aoConcluir: () => void; aoVoltar: () => void }) {
  const [quando, setQuando] = useState(`${hojeIso()}T10:00`);
  const { erros, erroGeral, enviando, enviar } = useEnvio("Call agendada.", aoConcluir);
  return (
    <Cabecalho titulo="Agendar call" descricao="Data e hora previstas. A call é opcional.">
      <Campo id="call-quando" rotulo="Data e hora" erro={erros.data_hora}>
        <Input id="call-quando" type="datetime-local" value={quando} onChange={(e) => setQuando(e.target.value)} {...aria(erros.data_hora, "call-quando")} />
      </Campo>
      <Rodape aoVoltar={aoVoltar} enviando={enviando} rotulo="Agendar" erroGeral={erroGeral} confirmar={() => enviar(() => agendarCall(leadId, { data_hora: quando }))} />
    </Cabecalho>
  );
}

const TEMPERATURAS = [
  ["quente", "Quente"],
  ["morno", "Morno"],
  ["frio", "Frio"],
] as const;

// Registro da call (11/12/2026): plano e valor, objeções, temperatura e anotações.
export function JanelaRegistrarCall(p: { leadId: number; planos: PlanoOferta[]; objecoes: Opcao[]; call: CallAtual } & Fluxo) {
  const [e, setE] = useState<EntradaCall>({ ...p.call, data: p.call.data ?? hojeIso() });
  const muda = <K extends keyof EntradaCall>(k: K, v: EntradaCall[K]) => setE((x) => ({ ...x, [k]: v }));
  const { erros, erroGeral, enviando, enviar } = useEnvio("Call registrada.", p.aoConcluir);
  return (
    <Cabecalho titulo={p.call.data ? "Editar call" : "Registrar call"} descricao="O lead passa a Call realizada. Só a data é obrigatória.">
      <Campo id="call-data" rotulo="Data da call" erro={erros.data}>
        <Input id="call-data" type="date" value={e.data} max={hojeIso()} onChange={(x) => muda("data", x.target.value)} {...aria(erros.data, "call-data")} />
      </Campo>
      <div className="grid gap-3 sm:grid-cols-2">
        <Campo id="call-plano" rotulo="Plano oferecido" erro={erros.plano_id}>
          <SelectNativo
            id="call-plano"
            value={e.plano_id}
            onChange={(x) => {
              const plano = p.planos.find((pl) => String(pl.id) === x.target.value);
              setE((atual) => ({ ...atual, plano_id: x.target.value, valor: atual.valor || plano?.valor || "" }));
            }}
            {...aria(erros.plano_id, "call-plano")}
          >
            <option value="">—</option>
            {p.planos.map((pl) => (
              <option key={pl.id} value={pl.id}>
                {pl.nome}
              </option>
            ))}
          </SelectNativo>
        </Campo>
        <Campo id="call-valor" rotulo="Valor oferecido (R$)" erro={erros.valor}>
          <Input id="call-valor" inputMode="decimal" placeholder="0,00" autoComplete="off" value={e.valor} onChange={(x) => muda("valor", x.target.value)} {...aria(erros.valor, "call-valor")} />
        </Campo>
      </div>
      <fieldset className="flex flex-col gap-2">
        <legend className="mb-2 text-sm font-medium">Temperatura</legend>
        <div className="grid grid-cols-3 gap-2">
          {TEMPERATURAS.map(([valor, rotulo]) => (
            <label key={valor} className="flex min-h-11 cursor-pointer items-center justify-center rounded-lg border text-sm has-[:checked]:border-primary has-[:checked]:bg-primary/5 has-[:checked]:font-medium">
              <input type="radio" name="call-temperatura" value={valor} checked={e.temperatura === valor} onChange={() => muda("temperatura", valor)} className="sr-only" />
              {rotulo}
            </label>
          ))}
        </div>
        {erros.temperatura && <p className="text-sm text-destructive">{erros.temperatura}</p>}
      </fieldset>
      <fieldset className="flex flex-col gap-2">
        <legend className="mb-2 text-sm font-medium">Objeções</legend>
        {p.objecoes.length === 0 ? (
          <p className="text-sm text-muted-foreground">Nenhuma objeção cadastrada (Cadastros › Motivos › Objeções).</p>
        ) : (
          <div className="grid gap-2 sm:grid-cols-2">
            {p.objecoes.map((o) => {
              const marcada = e.objecoes.includes(String(o.id));
              return (
                <label key={o.id} className="flex min-h-11 cursor-pointer items-center gap-2 rounded-lg border px-3 text-sm has-[:checked]:border-primary has-[:checked]:bg-primary/5">
                  <input
                    type="checkbox"
                    checked={marcada}
                    onChange={() => muda("objecoes", marcada ? e.objecoes.filter((x) => x !== String(o.id)) : [...e.objecoes, String(o.id)])}
                    className="accent-primary"
                  />
                  {o.nome}
                </label>
              );
            })}
          </div>
        )}
        {erros.objecoes && <p className="text-sm text-destructive">{erros.objecoes}</p>}
      </fieldset>
      <Campo id="call-anotacoes" rotulo="Anotações" erro={erros.anotacoes}>
        <Textarea id="call-anotacoes" value={e.anotacoes} onChange={(x) => muda("anotacoes", x.target.value)} {...aria(erros.anotacoes, "call-anotacoes")} />
      </Campo>
      <Rodape aoVoltar={p.aoVoltar} enviando={enviando} rotulo="Salvar call" erroGeral={erroGeral} confirmar={() => enviar(() => registrarCall(p.leadId, e))} />
    </Cabecalho>
  );
}

export function JanelaInteracao({ leadId, proximoSugerido, aoConcluir, aoVoltar }: { leadId: number; proximoSugerido: string | null; aoConcluir: () => void; aoVoltar: () => void }) {
  const [data, setData] = useState(hojeIso);
  const [descricao, setDescricao] = useState("");
  const [proximo, setProximo] = useState(proximoSugerido ?? "");
  const { erros, erroGeral, enviando, enviar } = useEnvio("Contato registrado.", aoConcluir);
  return (
    <Cabecalho
      titulo="Registrar contato"
      descricao={proximoSugerido ? "Anote o contato e confirme a data do próximo. A sugestão segue a cadência do follow-up." : "Contato anotado com o lead. Sem contato por 30 dias, o lead vai para o follow-up."}
    >
      <Campo id="interacao-data" rotulo="Data" erro={erros.data}>
        <Input id="interacao-data" type="date" value={data} max={hojeIso()} onChange={(e) => setData(e.target.value)} {...aria(erros.data, "interacao-data")} />
      </Campo>
      <Campo id="interacao-descricao" rotulo="O que foi conversado" erro={erros.descricao}>
        <Textarea id="interacao-descricao" value={descricao} onChange={(e) => setDescricao(e.target.value)} {...aria(erros.descricao, "interacao-descricao")} />
      </Campo>
      {proximoSugerido && (
        <Campo id="interacao-proximo" rotulo="Próximo contato" erro={erros.proximo}>
          <Input id="interacao-proximo" type="date" value={proximo} min={data} onChange={(e) => setProximo(e.target.value)} {...aria(erros.proximo, "interacao-proximo")} />
        </Campo>
      )}
      <Rodape
        aoVoltar={aoVoltar}
        enviando={enviando}
        rotulo="Registrar"
        erroGeral={erroGeral}
        confirmar={() => enviar(() => registrarInteracao(leadId, { data, descricao, ...(proximoSugerido && proximo ? { proximo } : {}) }))}
      />
    </Cabecalho>
  );
}

export function JanelaMotivo(p: {
  titulo: string;
  descricao: string;
  rotuloData: string;
  sucesso: string;
  motivos: Motivo[];
  motivoInicial: string;
  acao: (e: { data: string; motivo_id: string; detalhe: string }) => Promise<Resultado>;
  aoConcluir: () => void;
  aoVoltar: () => void;
}) {
  const [data, setData] = useState(hojeIso);
  const [motivo, setMotivo] = useState(p.motivoInicial);
  const [detalhe, setDetalhe] = useState("");
  const { erros, erroGeral, enviando, enviar } = useEnvio(p.sucesso, p.aoConcluir);
  const exige = p.motivos.find((m) => String(m.id) === motivo)?.exige_justificativa ?? false;
  return (
    <Cabecalho titulo={p.titulo} descricao={p.descricao}>
      <Campo id="motivo-lead" rotulo="Motivo" erro={erros.motivo_id}>
        <SelectNativo id="motivo-lead" value={motivo} onChange={(e) => setMotivo(e.target.value)} {...aria(erros.motivo_id, "motivo-lead")}>
          <option value="">Escolha…</option>
          {p.motivos.map((m) => (
            <option key={m.id} value={m.id}>
              {m.nome}
            </option>
          ))}
        </SelectNativo>
      </Campo>
      <Campo id="motivo-detalhe" rotulo={`Justificativa${exige ? "" : " (opcional)"}`} erro={erros.detalhe}>
        <Textarea id="motivo-detalhe" value={detalhe} onChange={(e) => setDetalhe(e.target.value)} {...aria(erros.detalhe, "motivo-detalhe")} />
      </Campo>
      <Campo id="motivo-data" rotulo={p.rotuloData} erro={erros.data}>
        <Input id="motivo-data" type="date" value={data} max={hojeIso()} onChange={(e) => setData(e.target.value)} {...aria(erros.data, "motivo-data")} />
      </Campo>
      <Rodape aoVoltar={p.aoVoltar} enviando={enviando} rotulo="Confirmar" erroGeral={erroGeral} confirmar={() => enviar(() => p.acao({ data, motivo_id: motivo, detalhe }))} />
    </Cabecalho>
  );
}

// RN-18: o Fechou abre o cadastro da aluna (ou vai direto à venda, se já é aluna).
export function JanelaFechou(p: { leadId: number; alunaVinculada: Opcao | null; alunas: Opcao[]; podeCadastrarAluna: boolean; aoVoltar: () => void }) {
  const router = useRouter();
  const [alunaId, setAlunaId] = useState("");
  const venda = (id: number | string) => router.push(`/alunas/${id}/contratos/novo?lead=${p.leadId}`);
  return (
    <Cabecalho titulo="Ganho" descricao="O ganho gera a venda: os dados do lead já vão preenchidos. O lead passa a Ganho quando a venda é registrada, e segue para o onboarding.">
      {p.alunaVinculada ? (
        <>
          <p className="text-sm">
            Lead vinculado a <span className="font-medium">{p.alunaVinculada.nome}</span>: a venda é registrada direto na ficha dele.
          </p>
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Button variant="outline" onClick={p.aoVoltar}>
              Voltar
            </Button>
            <Button onClick={() => venda(p.alunaVinculada!.id)}>Registrar a venda</Button>
          </div>
        </>
      ) : (
        <>
          {p.podeCadastrarAluna && (
            <Button onClick={() => router.push(`/alunas/nova?lead=${p.leadId}`)}>Cadastrar o aluno (dados do lead)</Button>
          )}
          <div className="flex flex-col gap-2 border-t pt-3">
            <Label htmlFor="fechou-aluna">Já é aluno? Escolha o cadastro</Label>
            <SelectNativo id="fechou-aluna" value={alunaId} onChange={(e) => setAlunaId(e.target.value)}>
              <option value="">Escolha…</option>
              {p.alunas.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.nome}
                </option>
              ))}
            </SelectNativo>
            <Button variant="outline" disabled={!alunaId} onClick={() => venda(alunaId)}>
              Registrar a venda para este aluno
            </Button>
          </div>
          <Button variant="ghost" onClick={p.aoVoltar}>
            Voltar
          </Button>
        </>
      )}
    </Cabecalho>
  );
}
