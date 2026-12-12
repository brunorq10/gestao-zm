/**
 * Código interno estável a partir de um nome: "Cartão de crédito à vista"
 * → "cartao_de_credito_a_vista". Usado nas listas de cadastro para que o
 * código do sistema não dependa do nome exibido.
 */
export function gerarCodigo(nome: string, tamanhoMaximo = 40): string {
  const codigo = nome
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, tamanhoMaximo)
    .replace(/_+$/, "");
  return codigo || "item";
}
