"use client";

import { useRouter } from "next/navigation";
import { FormularioContrato } from "./formulario-contrato";

type Props = Omit<React.ComponentProps<typeof FormularioContrato>, "aoSalvar" | "aoVoltar"> & {
  voltarPara: string;
  /** Para onde ir depois de salvar; padrão: ficha do contrato. */
  destinoAposSalvar?: string;
};

// Venda em página inteira: ao salvar, vai para a ficha do contrato.
export function PaginaFormularioContrato({ voltarPara, destinoAposSalvar, ...props }: Props) {
  const router = useRouter();
  return (
    <FormularioContrato
      {...props}
      aoSalvar={(id) => {
        router.push(destinoAposSalvar ?? `/contratos/${id}`);
        router.refresh();
      }}
      aoVoltar={() => router.push(voltarPara)}
    />
  );
}
