import { ArrowDown, ArrowUp, ArrowUpDown } from "lucide-react";
import Link from "next/link";
import { hrefCom } from "@/lib/listagem";

// Ordenação no servidor (RN-96): o cabeçalho é um link que troca a ordem na URL.
export function CabecalhoOrdenavel({
  caminho,
  params,
  campo,
  rotulo,
  ordemAtual,
  direcao,
  alinharDireita,
}: {
  caminho: string;
  params: Record<string, string | undefined>;
  campo: string;
  rotulo: string;
  ordemAtual: string;
  direcao: "asc" | "desc";
  alinharDireita?: boolean;
}) {
  const ativa = ordemAtual === campo;
  const proxima = ativa && direcao === "asc" ? "desc" : "asc";
  const Icone = !ativa ? ArrowUpDown : direcao === "asc" ? ArrowUp : ArrowDown;
  return (
    <Link
      href={hrefCom(caminho, params, { ordem: campo, direcao: proxima, pagina: undefined })}
      className={`inline-flex min-h-11 items-center gap-1.5 hover:text-foreground ${alinharDireita ? "justify-end" : ""}`}
      aria-label={`Ordenar por ${rotulo.toLowerCase()}`}
    >
      {rotulo}
      <Icone className={`size-3.5 ${ativa ? "text-foreground" : "text-texto-terciario"}`} />
    </Link>
  );
}
