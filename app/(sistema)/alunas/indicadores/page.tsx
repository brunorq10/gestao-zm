import type { Metadata } from "next";
import Link from "next/link";
import { CabecalhoPagina } from "@/components/estrutura/cabecalho-pagina";
import { EstadoVazio } from "@/components/estrutura/estado-vazio";
import { Barra, CHIP, Indicador, pct } from "@/components/indicadores/componentes";
import { exigirPermissao } from "@/lib/auth/sessao";
import { db } from "@/lib/db";
import { hojeEmSaoPaulo } from "@/lib/formatacao";
import { opcao, type ParametrosBusca } from "@/lib/listagem";
import { nomePais } from "@/lib/paises";
import { indicadoresAlunos, NAO_INFORMADO, type AlunoIndicador, type Grupo } from "@/lib/regras/indicadores-alunos";
import { AbasAlunos } from "../abas";
import { ROTULO_STATUS, statusDoAluno } from "../tipos";

export const metadata: Metadata = { title: "Indicadores de alunos — Método ZM" };

const RECORTES = ["todos", "ativos", "abandono", "inativos"] as const;
const ROTULO_RECORTE = { todos: "Todos", ativos: "Ativos", abandono: "Em abandono", inativos: "Inativos" } as const;
const ONDE = { todos: "de todos os alunos", ativos: "dos alunos ativos", abandono: "dos alunos em abandono", inativos: "dos alunos inativos" } as const;

// Indicadores da carteira de alunos (04/12/2026). Status pelo contrato mais
// recente não cancelado, como na lista de Alunos; cadastro cancelado fica fora.
export default async function IndicadoresAlunos({ searchParams }: { searchParams: Promise<ParametrosBusca> }) {
  await exigirPermissao("ver_indicadores");
  const sp = await searchParams;
  const recorte = opcao(sp, "recorte", RECORTES, "todos");

  const registros = await db.aluna.findMany({
    where: { cancelado_em: null },
    select: {
      sexo: true,
      data_nascimento: true,
      pais: true,
      estado: true,
      cidade: true,
      contratos: {
        where: { cancelado_em: null },
        orderBy: [{ data_fechamento: "desc" }, { id: "desc" }],
        take: 1,
        select: { plano_nome: true, estado: true },
      },
    },
  });
  const alunos: AlunoIndicador[] = registros.map((a) => ({
    status: statusDoAluno(false, a.contratos[0]?.estado ?? null) as AlunoIndicador["status"],
    sexo: a.sexo,
    nascimento: a.data_nascimento,
    pais: a.pais,
    estado: a.estado,
    cidade: a.cidade,
    plano: a.contratos[0]?.plano_nome ?? null,
  }));
  const r = indicadoresAlunos(alunos, hojeEmSaoPaulo(), recorte, nomePais, (s) => ROTULO_STATUS[s]);
  const semSexo = r.porSexo.find((g) => g.chave === NAO_INFORMADO)?.quantidade ?? 0;
  const doRecorte = recorte === "todos" ? r.total : r[recorte];
  const ondeAplica = ONDE[recorte];
  const pctDe = (n: number) => `${pct.format((n / r.total) * 100)}%`;

  return (
    <>
      <CabecalhoPagina naBarraSuperior titulo="Alunos" />
      <AbasAlunos atual="/alunas/indicadores" />

      {r.total === 0 ? (
        <EstadoVazio titulo="Nenhum aluno cadastrado" descricao="Os indicadores aparecem quando houver alunos. Cadastre o primeiro na aba Alunos." />
      ) : (
        <div className="flex flex-col gap-4">
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
            <Indicador titulo="Total de alunos" valor={String(r.total)} />
            <Indicador titulo="Ativos" valor={String(r.ativos)} detalhe={pctDe(r.ativos)} />
            <Indicador titulo="Em abandono" valor={String(r.abandono)} detalhe={pctDe(r.abandono)} />
            <Indicador titulo="Inativos" valor={String(r.inativos)} detalhe={pctDe(r.inativos)} />
            <Indicador
              titulo="Idade média"
              valor={r.idadeMedia === null ? "—" : `${pct.format(r.idadeMedia)} anos`}
              detalhe={recorte === "todos" ? undefined : `${ondeAplica[0]!.toUpperCase()}${ondeAplica.slice(1)}.`}
            />
          </div>

          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <nav aria-label="Recorte" className="flex w-fit gap-1 rounded-lg bg-secondary p-1 ring-1 ring-border ring-inset">
              {RECORTES.map((c) => (
                <Link key={c} href={c === "todos" ? "/alunas/indicadores" : `/alunas/indicadores?recorte=${c}`} aria-current={recorte === c ? "page" : undefined} className={CHIP}>
                  {ROTULO_RECORTE[c]}
                </Link>
              ))}
            </nav>
            <p className="text-xs text-texto-terciario">
              As distribuições abaixo mostram {doRecorte} {doRecorte === 1 ? "aluno" : "alunos"} ({ondeAplica}). Status é sempre da carteira inteira.
            </p>
          </div>

          <div className="grid gap-4 xl:grid-cols-2">
            <Secao id="status" titulo="Por status">
              <Distribuicao grupos={r.porStatus} rotulo="Status" />
            </Secao>
            <Secao
              id="sexo"
              titulo="Por sexo"
              nota={semSexo > 0 ? `${semSexo} ${semSexo === 1 ? "cadastro anterior" : "cadastros anteriores"} ao campo sem o sexo: edite a ficha do aluno para completar.` : undefined}
            >
              <Distribuicao grupos={r.porSexo} rotulo="Sexo" vazio={doRecorte === 0} />
            </Secao>
            <Secao id="faixa" titulo="Por faixa etária">
              <Distribuicao grupos={r.porFaixa} rotulo="Faixa" vazio={doRecorte === 0} />
            </Secao>
            <Secao id="plano" titulo="Por plano">
              <Distribuicao grupos={r.porPlano} rotulo="Plano" vazio={doRecorte === 0} />
            </Secao>
            <Secao id="pais" titulo="Por país">
              <Distribuicao grupos={r.porPais} rotulo="País" vazio={doRecorte === 0} />
            </Secao>
            <Secao id="estado" titulo="Por estado">
              <Distribuicao grupos={r.porEstado} rotulo="Estado" vazio={doRecorte === 0} />
            </Secao>
            <Secao id="cidade" titulo="Por cidade">
              <Distribuicao grupos={r.porCidade} rotulo="Cidade" vazio={doRecorte === 0} />
            </Secao>
          </div>
        </div>
      )}
    </>
  );
}

function Secao({ id, titulo, nota, children }: { id: string; titulo: string; nota?: string; children: React.ReactNode }) {
  return (
    <section aria-labelledby={id} className="min-w-0 rounded-xl border bg-card shadow-xs" data-secao={id}>
      <h3 id={id} className="px-4 pt-4 text-sm font-semibold">
        {titulo}
      </h3>
      {nota && <p className="px-4 text-xs text-texto-terciario">{nota}</p>}
      <div className="overflow-x-auto p-2">{children}</div>
    </section>
  );
}

function Distribuicao({ grupos, rotulo, vazio = false }: { grupos: Grupo[]; rotulo: string; vazio?: boolean }) {
  if (vazio) return <p className="p-2 text-sm text-muted-foreground">Nenhum aluno neste recorte.</p>;
  return (
    <table className="w-full min-w-[320px] text-sm" data-tabela={rotulo}>
      <thead>
        <tr className="border-b text-right text-xs text-muted-foreground">
          <th className="px-2 py-2 text-left font-medium">{rotulo}</th>
          <th className="px-2 py-2 font-medium">Alunos</th>
          <th className="px-2 py-2 font-medium">Participação</th>
        </tr>
      </thead>
      <tbody className="tabular-nums">
        {grupos.map((g) => (
          <tr key={g.chave} className={`border-b last:border-0 ${g.quantidade === 0 ? "text-texto-terciario" : ""}`}>
            <th scope="row" className={`px-2 py-2 text-left font-normal ${g.chave === NAO_INFORMADO || g.chave === "Outros" ? "text-muted-foreground italic" : ""}`}>
              {g.chave}
            </th>
            <td className="px-2 py-2 text-right">{g.quantidade}</td>
            <td className="px-2 py-2">
              <div className="ml-auto w-36">
                <Barra participacao={g.participacao} />
              </div>
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
