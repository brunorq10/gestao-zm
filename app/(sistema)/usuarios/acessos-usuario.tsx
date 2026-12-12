"use client";

// Últimos acessos do usuário (RN-90), paginados (RN-96).
import { ChevronLeft, ChevronRight } from "lucide-react";
import { useEffect, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { buscarAcessos } from "./acoes";
import type { AcessoLinha } from "./tipos";

type Pagina = { itens: AcessoLinha[]; pagina: number; totalPaginas: number; total: number };

export function AcessosUsuario({ usuarioId }: { usuarioId: number }) {
  const [pagina, setPagina] = useState(1);
  const [dados, setDados] = useState<Pagina | null>(null);
  const [erro, setErro] = useState(false);

  useEffect(() => {
    let ativo = true;
    buscarAcessos(usuarioId, pagina)
      .then((r) => ativo && setDados(r))
      .catch(() => ativo && setErro(true));
    return () => {
      ativo = false;
    };
  }, [usuarioId, pagina]);

  if (erro) return <p className="text-sm text-destructive">Não foi possível carregar os acessos.</p>;
  if (!dados) return <p className="text-sm text-muted-foreground">Carregando acessos…</p>;
  if (dados.total === 0) return <p className="text-sm text-muted-foreground">Nenhum acesso registrado ainda.</p>;

  return (
    <div className="flex flex-col gap-2">
      <ol className="flex flex-col divide-y rounded-lg border">
        {dados.itens.map((a) => (
          <li key={a.id} className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 text-sm">
            <span className="tabular-nums">{a.quando}</span>
            <span className="flex items-center gap-2">
              {a.ip && <span className="text-xs text-texto-terciario">{a.ip}</span>}
              {a.sucesso ? <Badge variant="neutro">Entrou</Badge> : <Badge variant="critico">{a.motivo ?? "Falhou"}</Badge>}
            </span>
          </li>
        ))}
      </ol>
      {dados.totalPaginas > 1 && (
        <div className="flex items-center justify-end gap-1 text-sm text-muted-foreground">
          <Button variant="outline" size="icon" aria-label="Acessos mais recentes" disabled={dados.pagina <= 1} onClick={() => setPagina(dados.pagina - 1)}>
            <ChevronLeft />
          </Button>
          <span className="px-2 tabular-nums">
            {dados.pagina} de {dados.totalPaginas}
          </span>
          <Button variant="outline" size="icon" aria-label="Acessos mais antigos" disabled={dados.pagina >= dados.totalPaginas} onClick={() => setPagina(dados.pagina + 1)}>
            <ChevronRight />
          </Button>
        </div>
      )}
    </div>
  );
}
