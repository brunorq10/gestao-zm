// WhatsApp da aluna (RN-21). Guardado só com dígitos, sempre com o código
// do país — alunas podem estar fora do Brasil.

/**
 * Normaliza o número digitado. Para aluna no Brasil, aceita também o
 * número só com DDD (10 ou 11 dígitos) e acrescenta o 55. Fora do Brasil,
 * exige o "+" com o código do país — sem ele não há como saber se o código
 * foi digitado. Devolve null se não der para montar um número plausível
 * (8 a 15 dígitos, padrão E.164).
 */
export function normalizarWhatsapp(texto: string, pais: string): string | null {
  if (pais !== "BR" && !texto.trim().startsWith("+")) return null;
  let digitos = texto.replace(/\D/g, "");
  if (pais === "BR" && !texto.trim().startsWith("+") && (digitos.length === 10 || digitos.length === 11)) {
    digitos = `55${digitos}`;
  }
  if (digitos.length < 8 || digitos.length > 15) return null;
  if (pais === "BR" && digitos.startsWith("55") && digitos.length !== 12 && digitos.length !== 13) return null;
  return digitos;
}

/** Exibição: "5527999998888" → "+55 (27) 99999-8888"; outros países: "+" e dígitos. */
export function formatarWhatsapp(digitos: string): string {
  if (digitos.startsWith("55") && (digitos.length === 12 || digitos.length === 13)) {
    const ddd = digitos.slice(2, 4);
    const numero = digitos.slice(4);
    const meio = numero.length === 9 ? 5 : 4;
    return `+55 (${ddd}) ${numero.slice(0, meio)}-${numero.slice(meio)}`;
  }
  return `+${digitos}`;
}

/** Link para abrir a conversa no WhatsApp. */
export function linkWhatsapp(digitos: string): string {
  return `https://wa.me/${digitos}`;
}
