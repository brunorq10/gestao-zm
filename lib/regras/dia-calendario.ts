// Datas de calendário (sem hora): nascimento, fechamento, primeiro treino...
// Representadas como Date à meia-noite UTC — o mesmo formato que o Prisma
// usa em colunas @db.Date. Nunca passam por fuso na conta.

/** "2000-02-29" → Date UTC; null se o texto não for uma data real. */
export function lerDiaCalendario(texto: string): Date | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(texto.trim());
  if (!m) return null;
  const [ano, mes, dia] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const data = new Date(Date.UTC(ano, mes - 1, dia));
  // Recusa datas que o Date "conserta" sozinho, como 30/02 → 02/03.
  if (data.getUTCFullYear() !== ano || data.getUTCMonth() !== mes - 1 || data.getUTCDate() !== dia) return null;
  return data;
}

/** Date UTC → "2000-02-29" (formato do <input type="date">). */
export function diaCalendarioParaTexto(data: Date): string {
  return data.toISOString().slice(0, 10);
}

/** Idade em anos completos na data `hoje` (ambos dias de calendário). */
export function calcularIdade(nascimento: Date, hoje: Date): number {
  let idade = hoje.getUTCFullYear() - nascimento.getUTCFullYear();
  const aindaNaoFezAniversario =
    hoje.getUTCMonth() < nascimento.getUTCMonth() ||
    (hoje.getUTCMonth() === nascimento.getUTCMonth() && hoje.getUTCDate() < nascimento.getUTCDate());
  if (aindaNaoFezAniversario) idade--;
  return idade;
}
