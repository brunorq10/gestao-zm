// Dados iniciais dos cadastros base (RN-07, RN-08, RN-10, RN-11).
//
// Idempotente: só cria o que ainda não existe. Nunca altera cadastro
// existente — mudança em cadastro é feita pela tela, com auditoria. Única
// correção: previsões de fases gravadas com a conta antiga (corrigirPrevisoes).
// Autoria de tudo: a conta técnica "sistema".
//
// Planos (RN-02) não entram no seed: são cadastrados pela tela de planos,
// com avaliações, call de entrega, fotos e bônus informados no cadastro.
import "dotenv/config";
import { prismaBase } from "../lib/db/cliente";
import { dbComo } from "../lib/db/auditoria";
import { gerarHashSenha } from "../lib/auth/senha";
import { previsaoOriginal } from "../lib/regras/fases";

const EMAIL_SISTEMA = "sistema@sistema.local";

// RN-07 e RN-60: quitação na origem = entrada única já quitada.
const FORMAS_PAGAMENTO = [
  { codigo: "pix_a_vista", nome: "Pix à vista", quitacao_na_origem: true },
  { codigo: "pix_parcelado", nome: "Pix parcelado", quitacao_na_origem: false },
  { codigo: "cartao_a_vista", nome: "Cartão de crédito à vista", quitacao_na_origem: true },
  { codigo: "cartao_parcelado", nome: "Cartão de crédito parcelado", quitacao_na_origem: true },
  { codigo: "cartao_recorrente", nome: "Cartão recorrente", quitacao_na_origem: false },
  { codigo: "boleto", nome: "Boleto", quitacao_na_origem: false },
  { codigo: "transferencia", nome: "Transferência", quitacao_na_origem: true },
  { codigo: "dinheiro", nome: "Dinheiro", quitacao_na_origem: true },
];

// RN-08. "Outro" exige justificativa.
const MOTIVOS_SAIDA = [
  { codigo: "financeiro", nome: "Financeiro" },
  { codigo: "resultado", nome: "Resultado" },
  { codigo: "saude_lesao", nome: "Saúde/lesão" },
  { codigo: "gravidez", nome: "Gravidez" },
  { codigo: "mudanca_rotina", nome: "Mudança de rotina" },
  { codigo: "abandono", nome: "Abandono" },
  { codigo: "outro_profissional", nome: "Outro profissional" },
  { codigo: "fim_natural", nome: "Fim natural" },
  { codigo: "outro", nome: "Outro", exige_justificativa: true },
];

// RN-10. "Outro" exige justificativa.
const MOTIVOS_NAO_FECHAMENTO = [
  { codigo: "preco", nome: "Preço" },
  { codigo: "timing", nome: "Timing" },
  { codigo: "concorrente", nome: "Foi para concorrente" },
  { codigo: "sem_retorno", nome: "Sem retorno" },
  { codigo: "sem_perfil", nome: "Não tinha perfil" },
  { codigo: "outro", nome: "Outro", exige_justificativa: true },
];

// RN-11.
const ORIGENS_LEAD = [
  { codigo: "instagram", nome: "Instagram" },
  { codigo: "indicacao", nome: "Indicação" },
  { codigo: "anuncio", nome: "Anúncio" },
  { codigo: "ex_aluna", nome: "Ex-aluna" },
  { codigo: "outro", nome: "Outro" },
];

// Objeções da call (11/12/2026), cadastráveis.
const OBJECOES = [
  { codigo: "preco", nome: "Preço" },
  { codigo: "tempo", nome: "Tempo" },
  { codigo: "falar_com_alguem", nome: "Precisa falar com alguém" },
  { codigo: "ja_tem_personal", nome: "Já tem personal" },
  { codigo: "outro", nome: "Outro" },
];

// Saídas (04/12/2026): categorias iniciais de despesa, cadastráveis.
const CATEGORIAS_DESPESA = [
  { codigo: "marketing", nome: "Marketing" },
  { codigo: "treinamento", nome: "Treinamento" },
  { codigo: "impostos", nome: "Impostos" },
  { codigo: "ferramentas", nome: "Ferramentas e software" },
  { codigo: "pessoal", nome: "Pessoal" },
  { codigo: "estrutura", nome: "Estrutura" },
  { codigo: "outros", nome: "Outros" },
];

async function contaSistema() {
  const existente = await prismaBase.usuario.findUnique({ where: { email: EMAIL_SISTEMA } });
  if (existente) return existente;
  // Única escrita pelo cliente base: a conta que é autora de todo o resto
  // não tem autor (CHECK usuarios_autor_obrigatorio permite só para ela).
  return prismaBase.usuario.create({
    data: { nome: "Sistema", email: EMAIL_SISTEMA, perfil: "sistema", ativo: false },
  });
}

/**
 * Decisão de 16/12/2026: troca a cada 60 dias e vigência em dias. Contratos
 * gravados com a conta antiga (56 dias) têm a previsão original cancelada, com
 * justificativa, e regravada. Idempotente: só mexe em quem está diferente.
 */
async function corrigirPrevisoes(sistemaId: number) {
  const banco = dbComo(sistemaId);
  const contratos = await banco.contrato.findMany({
    where: { cancelado_em: null, data_primeiro_treino: { not: null } },
    select: {
      id: true,
      data_primeiro_treino: true,
      duracao_meses: true,
      intervalo_troca_semanas: true,
      previsao_original: { where: { cancelado_em: null }, orderBy: { numero: "asc" }, select: { numero: true, inicio_previsto: true, fim_previsto: true } },
    },
  });
  const chave = (numero: number, inicio: Date, fim: Date) => `${numero}|${inicio.getTime()}|${fim.getTime()}`;
  let corrigidos = 0;
  for (const c of contratos) {
    const certa = previsaoOriginal(c.data_primeiro_treino!, c.duracao_meses, c.intervalo_troca_semanas);
    const gravada = c.previsao_original.map((p) => chave(p.numero, p.inicio_previsto, p.fim_previsto)).join();
    if (gravada === certa.map((p) => chave(p.numero, p.inicio, p.fim)).join()) continue;
    const justificativa = "Regra de 16/12/2026: troca a cada 60 dias e vigência contada em dias.";
    await banco.transacao(
      async () => {
        await banco.fasePrevisaoOriginal.updateMany({
          where: { contrato_id: c.id, cancelado_em: null },
          data: { cancelado_em: new Date(), cancelamento_justificativa: justificativa },
        });
        await banco.fasePrevisaoOriginal.createMany({
          data: certa.map((p) => ({ contrato_id: c.id, numero: p.numero, inicio_previsto: p.inicio, fim_previsto: p.fim, criado_por: sistemaId })),
        });
      },
      { justificativa, tempoLimiteMs: 120_000 },
    );
    corrigidos++;
  }
  console.log(`Previsões de fases: ${corrigidos} contrato(s) corrigido(s), ${contratos.length - corrigidos} já certo(s).`);
}

async function main() {
  const sistema = await contaSistema();
  const banco = dbComo(sistema.id);
  const criados: string[] = [];

  await banco.transacao(async () => {
    for (const [ordem, f] of FORMAS_PAGAMENTO.entries()) {
      if (await banco.formaPagamento.findUnique({ where: { codigo: f.codigo } })) continue;
      await banco.formaPagamento.create({ data: { ...f, ordem: ordem + 1, criado_por: sistema.id } });
      criados.push(`forma de pagamento: ${f.nome}`);
    }
    for (const [ordem, m] of MOTIVOS_SAIDA.entries()) {
      if (await banco.motivoSaida.findUnique({ where: { codigo: m.codigo } })) continue;
      await banco.motivoSaida.create({ data: { ...m, ordem: ordem + 1, criado_por: sistema.id } });
      criados.push(`motivo de saída: ${m.nome}`);
    }
    for (const [ordem, m] of MOTIVOS_NAO_FECHAMENTO.entries()) {
      if (await banco.motivoNaoFechamento.findUnique({ where: { codigo: m.codigo } })) continue;
      await banco.motivoNaoFechamento.create({ data: { ...m, ordem: ordem + 1, criado_por: sistema.id } });
      criados.push(`motivo de não fechamento: ${m.nome}`);
    }
    for (const [ordem, o] of ORIGENS_LEAD.entries()) {
      if (await banco.origemLead.findUnique({ where: { codigo: o.codigo } })) continue;
      await banco.origemLead.create({ data: { ...o, ordem: ordem + 1, criado_por: sistema.id } });
      criados.push(`origem de lead: ${o.nome}`);
    }
    for (const [ordem, o] of OBJECOES.entries()) {
      if (await banco.objecao.findUnique({ where: { codigo: o.codigo } })) continue;
      await banco.objecao.create({ data: { ...o, ordem: ordem + 1, criado_por: sistema.id } });
      criados.push(`objeção: ${o.nome}`);
    }
    for (const [ordem, c] of CATEGORIAS_DESPESA.entries()) {
      if (await banco.categoriaDespesa.findUnique({ where: { codigo: c.codigo } })) continue;
      await banco.categoriaDespesa.create({ data: { ...c, ordem: ordem + 1, criado_por: sistema.id } });
      criados.push(`categoria de despesa: ${c.nome}`);
    }

    // Administrador inicial vem do .env — nenhum dado pessoal ou senha no código.
    const nome = process.env["SEED_ADMIN_NOME"]?.trim();
    const email = process.env["SEED_ADMIN_EMAIL"]?.trim().toLowerCase();
    const senha = process.env["SEED_ADMIN_SENHA"];
    if (!nome || !email || !senha) {
      console.warn("Administrador não criado: defina SEED_ADMIN_NOME, _EMAIL e _SENHA no .env.");
    } else if (!(await banco.usuario.findUnique({ where: { email } }))) {
      await banco.usuario.create({
        data: {
          nome,
          email,
          perfil: "administrador",
          senha_hash: await gerarHashSenha(senha),
          criado_por: sistema.id,
        },
      });
      criados.push(`administrador: ${email}`);
    }
  // O build da Vercel roda longe do banco (EUA × São Paulo): cada consulta
  // demora e o limite padrão de 5 s não basta (11/12/2026).
  }, { tempoLimiteMs: 120_000 });

  console.log(criados.length ? `Criados:\n  ${criados.join("\n  ")}` : "Nada a criar: seed já aplicado.");
  await corrigirPrevisoes(sistema.id);
}

main()
  .catch((erro) => {
    console.error(erro);
    process.exitCode = 1;
  })
  .finally(() => prismaBase.$disconnect());
