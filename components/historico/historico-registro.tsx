"use client";

// Histórico de um registro (RN-89): um único ponto de consulta por
// registro, reunindo criação e todas as alterações.
import { useEffect, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { buscarHistorico, type ResultadoHistorico } from "@/lib/historico/acoes";

const TITULO = { criacao: "Cadastro", alteracao: "Alteração", cancelamento: "Cancelamento", reversao: "Reversão de cancelamento" } as const;

export function HistoricoRegistro({ tabela, registroId }: { tabela: string; registroId: number }) {
  const [resultado, setResultado] = useState<ResultadoHistorico | null>(null);

  useEffect(() => {
    let ativo = true;
    buscarHistorico(tabela, registroId)
      .then((r) => ativo && setResultado(r))
      .catch(() => ativo && setResultado({ erro: "Não foi possível carregar o histórico." }));
    return () => {
      ativo = false;
    };
  }, [tabela, registroId]);

  if (!resultado) return <p className="py-6 text-center text-sm text-muted-foreground">Carregando histórico…</p>;
  if ("erro" in resultado) return <p className="py-6 text-center text-sm text-destructive">{resultado.erro}</p>;

  const soCadastro = resultado.eventos.length === 1;
  return (
    <div className="flex flex-col gap-3">
      {soCadastro && (
        <p className="text-sm text-muted-foreground">Nenhuma alteração desde o cadastro.</p>
      )}
      <ol className="flex flex-col gap-3">
        {resultado.eventos.map((e) => (
          <li key={e.chave} className="rounded-lg border p-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <Badge variant={e.tipo === "cancelamento" ? "inativo" : "neutro"}>{TITULO[e.tipo]}</Badge>
              <span className="text-xs text-texto-terciario tabular-nums">{e.quando}</span>
            </div>
            <p className="mt-2 text-sm">
              por <span className="font-medium">{e.autor}</span>
            </p>
            {e.justificativa && (
              <p className="mt-2 rounded-md bg-muted px-2 py-1.5 text-sm">
                <span className="text-xs text-muted-foreground">Justificativa: </span>
                {e.justificativa}
              </p>
            )}
            {e.alteracoes.length > 0 && (
              <dl className="mt-2 flex flex-col gap-1.5 text-sm">
                {e.alteracoes.map((a) => (
                  <div key={a.campo} className="grid gap-0.5">
                    <dt className="text-xs text-muted-foreground">{a.campo}</dt>
                    <dd className="break-words">
                      <span className="text-texto-terciario line-through decoration-texto-terciario/60">{a.antes}</span>
                      <span className="px-1.5 text-texto-terciario" aria-hidden>→</span>
                      <span className="sr-only"> passou a </span>
                      <span>{a.depois}</span>
                    </dd>
                  </div>
                ))}
              </dl>
            )}
          </li>
        ))}
      </ol>
    </div>
  );
}
