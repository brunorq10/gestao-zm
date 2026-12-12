"use client";

import { useRouter } from "next/navigation";
import type { EntradaAluna } from "./esquema";
import { FormularioAluna } from "./formulario-aluna";

// Formulário da aluna em página inteira (decisão de 28/09/2026): ao salvar,
// vai para a ficha; ao voltar, retorna de onde veio.
export function PaginaFormularioAluna({
  id,
  inicial,
  voltarPara,
  leadId = null,
}: {
  id: number | null;
  inicial: EntradaAluna;
  voltarPara: string;
  /** RN-18: cadastro aberto pelo "Fechou" de um lead — depois dele, a venda. */
  leadId?: number | null;
}) {
  const router = useRouter();
  return (
    <FormularioAluna
      id={id}
      inicial={inicial}
      aoSalvar={(idSalvo) => {
        router.push(leadId ? `/alunas/${idSalvo}/contratos/novo?lead=${leadId}` : `/alunas/${idSalvo}`);
        router.refresh();
      }}
      aoVoltar={() => router.push(voltarPara)}
    />
  );
}
