import { Badge } from "@/components/ui/badge";

// Cor com significado fixo (BRD seção 14): em uso = neutro;
// inativo e cancelado = inativo (cinza).
export function SituacaoRegistro({ ativo, cancelado }: { ativo: boolean; cancelado: boolean }) {
  if (cancelado) return <Badge variant="inativo">Cancelado</Badge>;
  if (!ativo) return <Badge variant="inativo">Inativo</Badge>;
  return <Badge variant="neutro">Ativo</Badge>;
}
