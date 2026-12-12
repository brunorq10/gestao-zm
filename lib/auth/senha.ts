// Hash de senha (BRD seção 17: "senhas com hash, nunca em texto").
// Arquivo sem dependência do Next para ser usado também pelo seed.
import bcrypt from "bcryptjs";
import { randomInt } from "node:crypto";

const CUSTO = 12;

// Sem caracteres que se confundem ao ditar ou copiar à mão: 0/O, 1/l/I.
const ALFABETO_TEMPORARIA = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789";

/**
 * Senha temporária gerada pelo sistema (cadastro e redefinição). Mostrada
 * uma única vez; no banco fica só o hash. Aleatoriedade criptográfica.
 */
export function gerarSenhaTemporaria(tamanho = 12): string {
  let senha = "";
  for (let i = 0; i < tamanho; i++) senha += ALFABETO_TEMPORARIA[randomInt(ALFABETO_TEMPORARIA.length)];
  return senha;
}

export function gerarHashSenha(senha: string): Promise<string> {
  return bcrypt.hash(senha, CUSTO);
}

export function conferirSenha(senha: string, hash: string): Promise<boolean> {
  return bcrypt.compare(senha, hash);
}

// Usado quando o e-mail não existe: faz uma comparação de custo equivalente
// para que o tempo de resposta não revele quais e-mails estão cadastrados.
const HASH_FICTICIO = bcrypt.hashSync("comparacao-de-tempo-constante", CUSTO);

export async function gastarTempoDeComparacao(senha: string): Promise<void> {
  await bcrypt.compare(senha, HASH_FICTICIO);
}
