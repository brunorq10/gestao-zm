# Adiado e pendente

Registro do que ficou para depois, para que o "depois" não se perca.
Cada item diz o que falta, por que ficou e quando deve ser resolvido.

---

## Início com layout novo — 16/12/2026 (feito, aguardando aprovação)

- Pendências: saudação com a contagem, faixa de resumo por área, "Fazer hoje",
  "Próximos dias", bloco de Trocas com filtros e linha do tempo de 6 semanas.
  Os quadros de Contratos, Financeiro (7 e 30 dias), Saídas e totais do mês
  ficaram no fim da tela (decisão do usuário). "Parcelas vencidas" e
  "Follow-ups" saíram: estão no resumo e em "Fazer hoje".
- Caixinha (decisão do usuário): tabela `demandas_concluidas`, vale só no dia.
  Não dá baixa nem entrega treino; se a demanda seguir em aberto, volta no dia
  seguinte. Desfazer cancela a linha.
- Regras de texto e posição em `lib/regras/inicio.ts`. Cores: as variáveis do
  projeto, mais `--primary-suave` e `--primary-suave-texto`.
- `app/(sistema)/error.tsx`: aviso de erro com "Tentar de novo" em toda tela.

## Cartões sem explicação — 16/12/2026 (feito, aguardando aprovação)

- Saíram as frases que só explicavam o cartão ou a seção (Início, Trocas,
  indicadores de Alunos e do Comercial, Financeiro). Ficaram quantidades,
  percentuais, valores e datas.

## Trocas a cada 60 dias e valor da parcela na venda — 16/12/2026 (feito, aguardando aprovação)

- Fases e vigência em dias (ver CLAUDE.md). O aviso da Semana 7 continua no
  dia 42, agora 18 dias antes da troca: confirmar se deve mudar.
- O seed, que roda a cada publicação, cancela e regrava a previsão original
  de quem foi gravado com 56 dias (só quem está diferente).
- Venda: com mais de uma parcela, escolhe-se se o valor digitado é de cada
  parcela (padrão) ou o total. Vendas gravadas com o valor errado se corrigem
  em Editar venda.
- Conferir se o contrato assinado fala em meses: 12 meses passam a valer 360 dias.

## Trocas: ordenar pelo nome — 11/12/2026 (feito, aguardando aprovação)

- Padrão: a troca mais atrasada no topo (atrasadas por dias de atraso, depois
  quem troca primeiro). O cabeçalho "Aluno" ordena A–Z / Z–A (no celular,
  "Nome" acima da lista); "Mais atrasadas primeiro" volta ao padrão. A ordem
  vai na URL e se mantém com filtro, busca e página.
- Tela mais compacta (11/12/2026): filtros numa linha (lupa dentro da busca,
  busca com Enter), cabeçalho e linhas mais baixos, legenda na mesma linha da
  paginação. Em 1280×657 cabem 4 alunas antes de rolar.

## Financeiro › Por aluno: parcelas abrem no nome — 11/12/2026 (feito, aguardando aprovação)

- Tabela com 7 vendas à vista; da oitava em diante rola dentro dela, com o
  cabeçalho fixo (as parcelas abertas rolam junto). Paginação sempre visível
  (20 por página). No celular segue em cartões, sem limite de altura.

- Saiu a última coluna (ícone que levava às Parcelas) e a coluna
  "Últ. pagamento" e "Próx. vencimento" (pedidos de 11/12): a última coluna
  é Vencido. A exportação CSV continua com as duas datas.
- Clicar no nome do aluno abre, logo abaixo e identadas, as parcelas da
  venda: parcela (forma · nº/total), vencimento, pagamento, valor previsto,
  valor pago (principal), status e as ações — **Registrar baixa** e
  Lançamentos (mesma janela da aba Parcelas). Vale para todas as formas.
  Clicar de novo fecha; depois de uma baixa a venda continua aberta.
  "Abrir o contrato" fica no bloco das parcelas.
- O limite de 5 vendas visíveis (30/11/2026) saiu desta tela: com as
  parcelas abertas dentro da tabela, a página rola.
- Testado numa cópia do banco (baixa incluída); cópia descartada.

## Lead: ficha reorganizada, WhatsApp e arrastar no quadro — 11/12/2026 (feito, aguardando aprovação)

- **Ficha do lead:** topo com etapa, botão WhatsApp e ⋯ (registrar contato,
  editar, histórico, cancelar); à esquerda Próximo passo (frase + ações da
  etapa; a principal fica fixa no rodapé no celular), Follow-up e Linha do
  tempo; à direita Dados do lead e Call.
- **Etapas do follow-up (previsto × feito):** migration
  `contato_previsto` (backup `backups/antes-previsto-contato-2026-12-11.dump`)
  — coluna `previsto_para` em `interacoes_lead`, gravada com o próximo
  contato vigente quando o contato é registrado no follow-up. Contatos
  anteriores a 11/12 ficam "sem data prevista".
- **WhatsApp:** abre `wa.me` em aba nova (app no celular, WhatsApp Web no
  computador), na ficha e em cada cartão do quadro. Abrir dentro da tela do
  sistema não é possível: o WhatsApp Web bloqueia ser exibido em outro site.
- **Arrastar (só no computador):** soltar o cartão abre a janela da etapa
  (Call agendada → data e hora; Call realizada → registro da call;
  Follow-up → motivo do não fechou); desistir deixa o cartão onde estava.
  Para Novo não volta (aviso). Ao arrastar, aparecem as áreas Ganho (abre a
  venda) e Perdido (motivo). No celular, pelos botões da ficha.
- Testado numa cópia do banco (descartada).

## Comercial em funil — 11/12/2026 (feito, aguardando aprovação)

- **Decisões do usuário (11/12):** quadro em colunas; call registra plano e
  valor oferecidos, objeções (lista cadastrável, várias por call),
  temperatura e anotações; "Não fechou" leva ao **follow-up** com cadência
  automática **3, 7, 15 e 30 dias e depois a cada 30** (a data sugerida pode
  ser mudada); sai do follow-up por **Ganho** ou **Perdido** (manual, com
  motivo); lead em Novo/Call **30 dias sem contato vai sozinho ao
  follow-up** (substitui o grupo "Sem retorno" da RN-17).
- Migrations `funil_comercial` e `funil_comercial_regras` (backup em
  `backups/antes-funil-comercial-2026-12-11.dump`): etapa `follow_up` no
  enum, colunas `call_*` e `followup_inicio/proximo` no lead, tabelas
  `objecoes` e `leads_objecoes`. CHECKs: follow-up com início e próximo;
  motivo obrigatório no follow-up e no Perdido (RN-16); valor oferecido > 0.
  O valor gravado `nao_fechou` passou a ser exibido como **Perdido**; os
  leads antigos nesse estado ficaram como Perdido.
- Regra em `lib/regras/follow-up.ts` + `lib/regras/lead.ts` (testes em
  `lead.test.ts`). Follow-up por falta de contato é calculado; o primeiro
  contato registrado grava a etapa (motivo "Sem retorno"; a cadência começa
  nesse contato).
- Tela: quadro Novo · Call agendada · Call realizada · Follow-up (20
  cartões por coluna + "ver todos", paginado; no celular, uma coluna por
  aba); Ganhos e Perdidos em listas. Ficha com seções Follow-up e Call.
  "Voltar ao follow-up" reabre um Perdido (contato para hoje, com
  justificativa). Cancelar o contrato de um lead que ganhou pelo follow-up
  devolve-o ao follow-up.
- Início: quadro "Follow-ups" (atrasados e de hoje) e o próximo contato na
  agenda. Indicadores: "Objeções nas calls". Objeções em Cadastros › Motivos.
- Testado ponta a ponta numa cópia do banco (descartada); banco real só
  recebeu as migrations e as 5 objeções do seed.

## Alunos: datas do contrato na lista — 10/12/2026 (feito)

- Colunas **Contrato** (data da venda), **1º treino** e **Encerramento** (fim
  da vigência, com pausas e prorrogações), só para alunos ativos (onboarding,
  ativo, pausado, suspenso); demais com "—". Em onboarding só há a data do
  contrato.
- Para caber sem rolagem lateral (1366 px com menu aberto): saiu a coluna
  País (o país aparece na Cidade só para quem é do exterior), Estado e Cidade
  viraram "Cidade/UF", e o nome do plano pode quebrar em duas linhas.

## Fases que não cabem na vigência — 10/12/2026

- **Correção**: "fases restantes" partia da data em que a troca deveria ter
  acontecido; com troca atrasada, prometia fases que não cabiam mais (Helena:
  "Fase 1 de 4" → agora "de 3"). Passa a contar de hoje (`lib/regras/fases.ts`,
  teste novo).
- **Alerta** (decisão do usuário: vigência fixa, RN-04): "No ritmo atual, fará
  N das M fases do plano" na tela da troca; lista "Não vão completar todas as
  fases" na Visão geral; quadro no Início (Trocas).
- **Última fase curta** (ex.: fase 4 do semestral com ~15 dias): mantida.
- **Prorrogação manual da vigência (feito, plano aprovado)**: tabela
  `prorrogacoes` + `contratos.dias_prorrogados` (migration
  `20261210120000_prorrogacoes`; backup `backups/antes-prorrogacoes-2026-12-10.dump`).
  Fim da vigência = 1º treino + duração + dias de pausa + dias prorrogados (só o
  fim: fases e previsão original não mudam). Botão "Prorrogar vigência" na tela
  da troca (quando há fases que não cabem) e no ⋯ da ficha do contrato; lista e
  cancelamento (com justificativa) em Detalhes do contrato. Testado numa cópia.
- **Trocas**: paginação de 20 por página com os botões sempre visíveis.

## Finalizar contrato na troca — 05/12/2026 (feito)

- Na tela da troca, quando o aluno está na **última fase**, aparece "Finalizar
  contrato" (não renovou). Decisão do usuário: segue a RN-09 — só libera a
  partir do fim da vigência; antes disso o botão fica desabilitado com "a
  partir de dd/mm/aaaa" (sair antes é rescisão). Reaproveita o encerramento
  da ficha do contrato (motivo da lista, RN-34, auditoria); data padrão = fim
  da vigência. Encerrado sai da fila de Trocas, do Início e dos contadores.
- Testado numa cópia do banco (Rafaela: encerrada, saiu da fila 14 → 13).

## Ficha do aluno reestruturada — 04/12/2026 (feito)

- Ordem: cabeçalho (Registrar venda, Editar, Histórico, ⋯) → **Visão geral**
  (cadastro compacto com "aluno desde" e nº de contratos; Total vendido, Total
  pago, Falta pagar, Vencido de todos os contratos válidos) → **Plano vigente**
  (valor, forma, vigência, fase, financeiro do contrato, pendências) → abas
  **Histórico de treinos** (prevista × realizada por fase, de cada contrato),
  **Histórico financeiro** (todas as parcelas: valor, pago, pago em, saldo,
  situação, com total) e **Contratos**.
- Números seguem as definições do CLAUDE.md (Pago = principal; multa/juros ao
  lado). Conferido contra Financeiro › Por aluno.

## Vários anos no Financeiro — 04/12/2026 (feito)

- Filtro "Ano" em lista suspensa com caixas de marcar e "Aplicar" (pedido do
  usuário: não em botões). Saídas em vermelho no Fluxo; saldo verde/vermelho.
- Vendas, Saídas e Fluxo de caixa aceitam um ou mais anos (`?anos=2025,2026`;
  o antigo `?ano=` continua valendo). Os anos escolhidos se **somam**: cartões
  com o total do período; tabelas mês a mês listam mês/ano em sequência. Com
  mais de um ano, o filtro de mês fica em "ano todo". Regra em
  `lib/regras/periodo-anos.ts` (6 testes); `vendasPorMes` aceita vários anos.
- Abas do Financeiro: Vendas · Por aluno · Parcelas · Saídas · Fluxo de caixa.
- Fluxo: cartões sem texto explicativo; Saldo (entradas − saídas) verde ou
  vermelho; tabela com coluna Saldo por mês e "Entradas" na mesma base do cartão.

## Saídas (despesas) — 04/12/2026 (feito)

O BRD não trata despesas; regras decididas com o usuário em 04/12/2026.
- **Banco**: `categorias_despesa`, `despesas_fixas`, `despesas` (migration
  `20261204150000_saidas`; backup `backups/antes-saidas-2026-12-04.dump`).
  Auditoria, sem exclusão, CHECKs de valor/dia/meses; um lançamento por mês
  de cada fixa (índice único, mesmo cancelado não volta).
- **Despesa fixa** gera sozinha o lançamento de cada mês, até o mês seguinte ao
  atual (autor: conta "sistema"); dia 31 em mês curto = último dia. Editar a
  fixa vale para os meses ainda não gerados e os lançamentos dela não pagos
  de hoje em diante; dá para mudar o valor de um mês só. Encerrar cancela os
  meses seguintes não pagos; reabrir volta a gerar.
- **Pagamento automático**: pago no vencimento, sem ação. **Manual**: "A
  pagar" até "Marcar como pago" (com data); depois do vencimento, "Vencida".
- **Telas**: Financeiro › Saídas (Lançamentos | Despesas fixas); Motivos ›
  Categorias de despesa (7 iniciais, cadastráveis); Fluxo de caixa com cartão
  Saídas no ano (a pagar e saldo), gráfico só entradas × saídas e tabela
  Vendido · Previsto receber · Recebido · Saídas; lançamentos do mês com a aba
  Saídas pagas; Início com "Saídas a pagar" (vence hoje + vencidas, esta
  semana, próxima semana — só as manuais).
- Testes: `lib/regras/despesas.ts` (17). Teste de ponta a ponta numa cópia do
  banco (cadastro, geração, dia 31, automático, marcar pago, encerrar,
  cancelar, editar um mês, Fluxo e Início).
- **Pendente**: indicador de despesas por categoria; anexar comprovante (o
  sistema não guarda arquivos); a geração roda ao abrir as telas (sem tarefa
  agendada) — se ninguém abrir o sistema num mês, o lançamento nasce no
  primeiro acesso, com a data de vencimento correta.
- **Não rodar duas instâncias `next dev` na mesma pasta**: dividem a `.next`
  e uma quebra a outra (aconteceu no teste). Para a cópia de teste, parar a
  principal antes.

## Auditoria dos números — 04/12/2026 (feito)

Conferência das telas contra consultas diretas no banco (vendas, recebido,
líquido, taxas, a receber, vencido, status, fases, leads): os totais batiam.
Divergências de critério e de nome corrigidas, com decisão do usuário:

- **Ativo** sem abandono em todo o sistema (Alunos › Indicadores: 18 ativos,
  1 em abandono, 1 inativo; igual à carteira de Trocas e do Comercial).
- **Última fase** exclui vigência encerrada; novo filtro "Vigência encerrada"
  em Trocas; o quadro "Vencidos" do Início aponta para ele.
- **Onboarding parado (RN-42)** só com item pendente; checklist completo no
  prazo não é atraso (`lib/regras/onboarding.ts`, 3 testes novos).
- **Vendas**: cartões, tabela Por mês, linhas e CSV na mesma base
  (`lib/regras/vendas-por-mes.ts`, 6 testes). Recebido inclui multa e juros;
  a tabela ganhou "Antes de"/"Depois de" o ano, e o total é igual aos cartões.
  Por aluno e ficha do contrato mostram a multa/juros ao lado do "Pago".
- **Vencimentos**: Início e Parcelas com "Vence nos próximos 7 dias" (mesma
  janela e mesmo número), datas finais escritas nos quadros.
- Textos: "Chegaram na semana 7"; "Ativos: status ativo, com treino em
  andamento"; troca prevista para hoje que já é atrasada aparece marcada.
- **Não conciliado**: "N demandas a fazer hoje" do Início vem do calendário,
  não da soma dos quadros.
- Definições registradas em CLAUDE.md ("Definições únicas dos números").

## Indicadores de Alunos — 04/12/2026 (feito)

- **Campo `alunas.sexo`** (enum `Sexo`: masculino, feminino), migration
  `20261204120000_sexo_aluno`; backup em `backups/antes-sexo-aluno-2026-12-04.dump`.
  Obrigatório no cadastro e na edição; os 20 cadastros anteriores ficam nulos
  ("Não informado") até alguém editar a ficha. **Pendente:** completar o sexo
  desses cadastros.
- **Aba Indicadores em Alunos** (`/alunas/indicadores`): total, ativos,
  inativos, idade média; distribuição por status, sexo, faixa etária, plano,
  país, estado e cidade (10 maiores + Outros), com recorte Todos / Ativos /
  Inativos. Cálculo em `lib/regras/indicadores-alunos.ts` (14 testes).
- **Decisão:** ativo = contrato em andamento (em onboarding, ativo, pausado,
  suspenso, abandonado); inativo = encerrado, rescindido, sem contrato.
  Cadastro cancelado fica fora.
- Faixas etárias (até 24, 25–34, 35–44, 45–54, 55+) escolhidas sem regra do
  BRD; ajustar se o negócio usar outras.

## Redesenho de UX — 30/11/2026 (feito)

- **Contadores no menu:** Onboarding (pendência ativa ou prazo estourado),
  Trocas (fases atrasadas) e Financeiro (parcelas vencidas), em
  `app/(sistema)/_inicio/contadores.ts`. Calculados a cada navegação; se um
  dia pesar, cachear por alguns minutos.
- **Busca global (Ctrl+K):** alunos por nome ou CPF e leads por nome, 8 de
  cada, respeitando permissão. Contratos, parcelas e planos ficam fora por
  enquanto.
- **Ficha do contrato:** cabeçalho de resumo (Vigência, Treino, Financeiro)
  e abas Financeiro / Onboarding / Detalhes.
- **Ficha do aluno:** duas colunas (dados pessoais | contrato atual e
  histórico de contratos).
- **Menu "⋯ Mais ações"** nas fichas: cancelar registro, abandono e pausa
  médica saem do corpo da tela. Retornar da pausa continua à vista.
- **Situação com bolinha + texto** no lugar dos balões coloridos nas fichas
  (contrato, aluno, trocas, checklist do onboarding).
- **Ação principal fixa no rodapé do celular:** "Registrar entrega" (Trocas)
  e "Registrar entrega do treino inicial" (Onboarding). É o mesmo botão;
  a janela é a mesma.
- **Formulário de venda** em duas colunas com "Resumo da venda" ao vivo
  (parcelas calculadas por `gerarParcelas`).
- **Esqueletos de carregamento** nas telas principais.
- **Exportar CSV** (Excel pt-BR: `;`, vírgula decimal, BOM): Vendas, Por
  aluno e Parcelas. Respeita os filtros da tela; sem login, vai para /entrar.
- **Ficha do contrato, aba Financeiro:** o antigo "Pago pelo aluno" (soma da
  condição de pagamento, RN-25) passou a se chamar "Total a pagar pelo aluno"
  (também no resumo da venda, em Vendas e no CSV), e ganhou os cartões "Já pago"
  (com o líquido na conta) e "Falta pagar" (com vencido e próximo vencimento).
- **Aba "Histórico de treinos"** na ficha do contrato: por fase, a data prevista
  no contrato, a realizada e a diferença em dias.
- **Pendente:** busca por contrato/parcela; contadores sem cache; telas de
  Comercial e Cadastros ainda sem o menu "⋯" (não têm ações raras hoje).

## Rodada de validação — 30/11/2026 (decisões do usuário)

Decisões que estavam marcadas "confirmar" neste arquivo, respondidas em
quatro rodadas. **Confirmadas sem mudança:**
- Faixas de atraso: 1–10 dias "cobrar"; 11–45 "passível de suspensão"
  (suspensão liberada após 10 dias, RN-68); 46+ "passível de cobrança judicial".
- Pago pela aluna **abaixo** do vendido: permitido, com aviso.
- Forma de pagamento já usada que muda a quitação na origem: as vendas
  antigas ficam como foram vendidas (a venda guarda o comportamento, RN-05).
- Baixa em lote: **não** por enquanto ("Parcelas da aluna" atende).
- Pendências da aluna em Trocas: a lista atual vale inteira.
- Bolinha das Trocas: última fase em âmbar.
- Renovação: só contrato ativo; botão em qualquer momento da vigência.
- Abandono: marcação manual na data constatada (sem exigir 30 dias); a
  volta não apaga a perda do mês em que foi marcado.
- Indicadores: rescisão fora da taxa de renovação; ex-aluna que volta com
  contrato novo conta como nova.
- Motivos: o administrador pode cadastrar novos (lista fechada só na escolha).
- Editar venda: motivo sempre obrigatório; o plano não muda depois da venda.

**Com mudança (feitas em 30/11/2026):**
- **Dias úteis:** Carnaval (segunda e terça), Sexta-feira Santa e Corpus
  Christi deixam de ser dias úteis (revê a P-04). Datas móveis calculadas
  pela Páscoa em `lib/regras/dias-uteis.ts` (15 testes novos). Prazos de
  onboarding já gravados não são recalculados.
- **"Este mês" → "Próximos 30 dias"** nas Trocas previstas (Visão geral) e
  no Financeiro do Início ("Vence nos próximos 30 dias"). Os totais do
  Comercial no Início seguem o mês do calendário.
- **Lead volta ao funil** quando o contrato dele é cancelado como registro:
  vai para a etapa em que estava (call realizada, call agendada ou novo),
  sem contrato e sem desfecho; a aluna continua vinculada. Reverter o
  cancelamento fecha o lead de novo com o mesmo contrato (achado pela
  auditoria), se ele não teve outro desfecho. Testado numa cópia do banco.
- **Textos no masculino genérico** ("aluno", "alunos") em toda a interface;
  rotas, código e banco continuam `alunas`.
- **Sessões (feito):** coluna `usuarios.sessoes_validas_desde` (migration
  `20261130120000_sessoes_validas_desde`). Inativar, cancelar, redefinir
  senha e trocar a própria senha gravam o corte; sessão emitida antes dele
  vale como deslogada. Quem troca a própria senha tem a sessão renovada e
  continua dentro. Sessão expira em 7 dias sem uso (renovada a cada 24 h de
  uso). Testado numa cópia do banco.

Os demais pontos "confirmar" mais abaixo, de natureza técnica (validações
de data, limites de digitação, formatos), seguem como estão salvo
indicação em contrário.

## Ordem de construção alterada (28/09/2026)

- **Onboarding passa a ser a etapa 3, antes de Fases de treino** (no BRD,
  seção 3, era a 5ª). Motivo: é a etapa logo após a venda e antecede a
  liberação do treino. CLAUDE.md atualizado; **o BRD ainda mostra a ordem
  antiga**.

## Modo claro — 01/10/2026 (aguardando aprovação)

- Pedido do usuário: opção de modo claro e visual passando de escuro para
  branco. **Claro virou o padrão**; o escuro continua disponível.
- Botão lua/sol no rodapé do menu (computador e celular). A troca é
  imediata e fica no cookie `tema` deste navegador — **é por aparelho, não
  por usuário** (não há coluna no banco). Se Amanda e o administrador
  quiserem a preferência acompanhando a conta, vira campo em `usuarios`.
- Cores de status no claro: mesmo significado, tons mais fortes
  (`#DC2626`, `#B45309`, `#047857`) — os do escuro ficam ilegíveis como
  texto sobre branco. CLAUDE.md atualizado.
- Os gráficos (fluxo de caixa, vendas) agora leem as variáveis do tema.
- A tela de entrar segue o cookie; sem cookie, abre no claro.

### Redesenho visual — 01/10/2026 (aguardando aprovação)

Pedido: "cara de sistema profissional", liberdade total na estética.
Mudou só a aparência; nenhuma regra, texto de negócio ou fluxo mudou.
- Fonte Inter; títulos em semibold; títulos de página maiores; rótulo
  da categoria (ex.: CONTRATO) em índigo.
- Menu lateral escuro com monograma ZM, indicador da tela ativa e
  avatar com iniciais; barra superior com "onde estou" e a data.
- Cartões com sombra leve; tabelas com cabeçalho em caixa alta sobre
  fundo neutro; filtros em controle segmentado; etiquetas maiores com
  contorno; campos e botões secundários sobre fundo branco.
- Números dos cartões de indicador maiores (KPIs).
- Entrar e trocar senha: tela dividida, painel da marca à esquerda.
- ~~Referências "(RN-xx)" nos textos de ajuda~~ — retiradas em 30/11/2026
  (ver abaixo).

### Ajustes de 30/11/2026 (aguardando aprovação)

- **Referências ao BRD retiradas da interface.** "(RN-xx)", "(seção x)",
  "(Fluxo x)" e "(BRD seção x)" saíram de 150 textos de ajuda, rótulos,
  dicas e mensagens de erro em `app/` e do rótulo "Abandono (marcação)"
  dos indicadores. **Continuam nos comentários do código e nos testes**,
  onde a regra precisa ficar rastreável. "(cláusula 12.2)" ficou: é do
  contrato assinado, não do BRD. Mensagens internas de programação em
  `lib/db/auditoria.ts` também ficaram (não aparecem para o usuário).
- **Botão sanduíche na barra superior (computador)** recolhe o menu
  lateral a uma faixa de ícones (72px) e expande de volta. Recolhido: nome
  da tela ao passar o mouse, grupos separados por divisor, rodapé só com
  tema, trocar senha e sair (o avatar some para caber em notebook). A
  escolha fica no cookie `menu` deste navegador, como o tema. No celular
  nada mudou (já havia o sanduíche com o menu em gaveta). Em telas com
  menos de ~800px de altura, a lista de ícones rola.
- **"Alunas" → "Alunos"** no menu, no título da tela, nos links de volta
  e na aba de Indicadores. O resto dos textos ("Nome da aluna", coluna
  ALUNA, "alunas em onboarding"...) segue no feminino; rotas e banco não
  mudam (`/alunas`, tabela `alunas`). **Confirmar** se o masculino/neutro
  deve valer em todo o sistema.
- **Onboarding — coluna Situação** só com "Em progresso" ou "Concluído"
  (os 4 itens do checklist feitos), sem balão. O detalhe (o que trava, há
  quantos dias, prazo) fica ao passar o mouse e na ficha do contrato; a
  urgência continua no filtro "Pendências (15+ dias)", na ordem da fila e
  no painel Início.
- **Título repetido retirado** das 14 telas principais do menu (Alunos,
  Comercial, Onboarding, Trocas, Financeiro ×3, Indicadores ×3, Planos,
  Formas de pagamento, Motivos, Usuários): no computador o nome já está na
  barra superior; saíram o título, a descrição e o rótulo da categoria
  (`CabecalhoPagina naBarraSuperior`). No celular, sem barra, o título
  fica. Formulários e fichas mantêm título e descrição (o título deles não
  repete a barra: "Nova venda", nome da aluna...). Início mantém o
  "Olá, Bruno" com a contagem de demandas.
- **Menos espaço vazio e topo congelado** (pedido de 30/11/2026):
  - Ações das telas principais ("Nova aluna", "Novo lead"...) e abas
    (Financeiro, Indicadores, Motivos, Início) foram para a **barra
    superior** no computador (`NaBarra`, `AbasTela`); no celular ficam na
    página. A data da barra só aparece em telas largas (≥1280px).
  - No computador, a barra fica parada e só o conteúdo rola. Nas 10 telas
    de listagem (`data-tela-fixa`), resumos, filtros e o **cabeçalho da
    tabela ficam congelados**; só as linhas rolam (`data-rolagem`,
    regras em `app/globals.css`).
  - **Comercial com 3 filtros** (decisão do usuário): Em aberto · Sem
    retorno · Encerrados (Fechou + Não fechou). Os atalhos do Início para
    "Calls da semana" e "Call feita, sem desfecho" abrem "Em aberto", que
    já mostra as calls primeiro.
  - Financeiro: filtros encurtados ("Vencendo", "A conferir") para caber
    numa linha; cartões de resumo mais baixos. Indicadores: ano e meses na
    mesma linha. Filtros não quebram o rótulo no meio, no celular.
- **Trocas de treino redesenhada como linha do tempo** (pedido de
  30/11/2026: visão macro de cada aluna em cada fase). Cada fase é um
  marco ligado ao próximo: ✓ verde = trocado (data real, em destaque),
  anel índigo = fase atual, anel na cor da situação = próxima troca
  recalculada, círculo cinza = fase futura (só a prevista). Embaixo de
  cada data, a prevista original ("prev.") e o desvio da seção 18 ("no
  prazo", "N dias antes", "N dias depois" em vermelho). Situação da aluna
  em uma linha (ponto colorido + rótulo + detalhe), sem balão; "fase X de
  Y" ao lado do plano; coluna da aluna fixa ao rolar para o lado; legenda
  abaixo da tabela. No celular, a mesma leitura em lista por fase.
  - Ajuste do mesmo dia: cada fase mostra só **Prev.** (previsão original)
    e **Real.** (data da troca); a próxima troca recalculada ficou na dica
    ao passar o mouse. Coluna da aluna: bolinha + nome, plano e
    "Possui pendência (N)" — clicável, abre a lista — ou "Sem pendência".
  - **Bolinha (confirmar):** verde = no prazo (em andamento); âmbar =
    pendente (Semana 7, material recebido, em montagem ou última fase);
    vermelho = atrasada; cinza = pausa médica.
  - **O que conta como pendência (confirmar)** — `trocas/pendencias.ts`,
    só junta o que os módulos já calculam: parcelas vencidas com saldo;
    contrato suspenso; contrato não assinado, fotos iniciais, anamnese
    inicial e cadastro no MFIT faltando no onboarding; troca atrasada;
    fotos e anamnese da troca faltando a partir da Semana 7; vigência
    encerrada sem renovar/encerrar; pausa com retorno vencido. Fora:
    líquido a conferir (é conferência interna, não da aluna).
  - Saíram a frase "Prev. = … · Real. = …" e a contagem "N alunas com
    treino em andamento" (`Paginacao semContagem`: os botões de página só
    aparecem quando houver mais de uma); a tabela ocupa o espaço liberado.
- **Onboarding com o mesmo desenho** (30/11/2026; componentes
  compartilhados em `components/estrutura/linha-do-tempo.tsx`): bolinha +
  nome, plano e "Fechado em"; MFIT → Anamnese → Fotos → Contrato →
  Treino inicial como linha do tempo (✓ com a data, anel no próximo passo,
  "Pendente"); Treino inicial mostra Prazo e Real.; coluna Situação
  (Em progresso / Concluído) mantida; sem contagem. **Bolinha (confirmar):**
  verde = no prazo; âmbar = pronto para entregar; vermelho = 15+ dias do
  fechamento (RN-42) ou prazo de 7 dias úteis vencido (RN-37).
- **Alunos e Comercial no padrão das tabelas** (30/11/2026):
  - **Alunos:** colunas Aluno · CPF · País · Estado · Cidade · Plano ·
    Status (o cadastro já tinha país/estado/cidade; agora aparecem). Saiu
    a aba "Canceladas" (decisão do usuário): cadastro cancelado por engano
    fica na lista com status **Cancelado**. **Status = estado do contrato
    atual** (Em onboarding, Ativo, Pausado, Suspenso, Abandonado,
    Encerrado, Rescindido) ou Sem contrato — decisão do usuário. Filtros
    de **Status** (com a quantidade) e **Plano**, mais a busca; como o
    status depende do contrato mais recente, filtra e pagina no servidor
    em memória (revisar se passar de alguns milhares de cadastros).
  - **Comercial:** a lista virou tabela — Lead · Origem · WhatsApp ·
    Entrada · Etapa · Últ. contato · Call (data + agendada/realizada).
    Coluna Desfecho retirada a pedido (30/11). Último contato em vermelho quando "Sem
    retorno".
  - As duas sem a linha de contagem; etapa e status com ponto colorido
    (`PontoSituacao`).
- **Financeiro → Vendas: controle de vendas** (30/11/2026, `/financeiro/vendas`):
  período por ano ou mês; filtros de plano, forma de pagamento, tipo
  (nova/renovação) e nome do aluno; cartões Vendas, Valor vendido, Ticket
  médio, Recebido e A receber (com o vencido); resumos Por mês (no ano),
  Por plano e Por forma — clicar numa linha filtra a tela; lista de cada
  venda: data, aluno, plano, tipo, pagamento (formas, parcelas e valor de
  cada parte), vendido, recebido e situação (Quitada, Em dia, Em atraso
  há N dias), com cabeçalho fixo. Mesmos cálculos dos Indicadores
  (`indicadores-vendas`) e do "Por aluna" (`resumo-financeiro`): os
  totais batem entre as telas (conferido com os dados fictícios). Venda
  cancelada como registro não entra.
  - Ajuste do mesmo dia: **Por mês** em linha inteira, com Vendas ·
    Vendido · Recebido · Ticket médio e total do ano. Recebido do mês =
    pela data do pagamento, de qualquer venda, principal + encargos −
    estornos (mesma regra do Fluxo de caixa; conferido). Por isso o total
    da coluna pode diferir do cartão "Recebido" (este é só o principal das
    vendas do período). Por plano e Por forma lado a lado, embaixo.
  - Abas do Financeiro reordenadas: Vendas · Fluxo de caixa · Por aluna ·
    Parcelas. O menu Financeiro abre em Vendas (`prefixo` no item do menu
    mantém o destaque em todas as abas); `/financeiro` continua sendo
    Parcelas (os atalhos do Início apontam para lá).
  - Lista de vendas com **7 linhas visíveis** e rolagem própria (cabeçalho
    fixo). A altura é medida nas 7 primeiras vendas (`LimiteLinhas`), porque
    venda com mais de uma forma de pagamento ocupa mais altura. Até 7
    vendas, a caixa fica do tamanho da tabela. No celular, lista normal.
  - **Fluxo de caixa → Mês a mês** com **5 meses visíveis** e rolagem
    própria; cabeçalho fixo no topo e a linha "Total do ano" fixa embaixo
    (foi para um `tfoot`).
    Diferenciados: cabeçalho em cinza (`bg-secondary`), títulos em negrito e
    linha dupla embaixo; total com a mesma formatação (fundo cinza, negrito,
    linha dupla em cima). A faixa escura foi descartada pelo usuário.
- **Menu Indicadores retirado** (30/11/2026), telas redistribuídas:
  - Indicadores → Alunos virou **Trocas de treino → Visão geral**
    (`/trocas/visao-geral`), sem a lista "Todas em carteira" (pedido). Os
    cartões agora abrem a tela onde aquelas alunas são tratadas (Alunos,
    Onboarding, Trocas filtradas); as barras (por fase, tempo de contrato,
    fim da vigência) ficaram só de leitura.
  - Indicadores → Negócio virou **Comercial → Indicadores**
    (`/comercial/indicadores`), sem mudança de conteúdo (decisão do
    usuário entre Comercial, Financeiro ou excluir).
  - Indicadores → Vendas saiu: coberto por **Financeiro → Vendas**.
  - Atalhos do Início ("Contratos" → Visão geral; vigência encerrada e
    renovação → Trocas filtradas em "Última fase") e revalidações
    atualizados. Peças de período/cartão foram para
    `components/indicadores/componentes.tsx`. A permissão
    `ver_indicadores` continua valendo nas telas movidas. Cópia da pasta
    antiga guardada fora do projeto antes da remoção.
- **Financeiro → Parcelas** (30/11/2026): saiu a etiqueta de situação da
  linha ("Vencida há N dias — passível de …"); a situação vai na cor do
  vencimento (vermelho vencida, âmbar vencendo) e o texto completo fica na
  dica. Vale onde a linha de parcela aparece (Parcelas, detalhe do mês no
  Fluxo, ficha do contrato). Novo botão **Parcelas da aluna**: a mesma tela
  só com as parcelas dela (`?aluna=ID`), de todos os contratos, em ordem
  de vencimento, cada uma com "Registrar baixa" — para baixar várias em
  sequência. **Baixa em lote** (marcar várias e baixar de uma vez) não foi
  feita: cada baixa pede o líquido (RN-63); decidir se vale e como tratar
  o líquido antes de construir.
  - Linha de parcela com a coluna **Pago em** (data da baixa; se houve mais
    de uma, a última + "+N", todas na dica). Aparece também em "Parcelas da
    aluna".
- **Financeiro → Por aluna virou tabela** (30/11/2026): Aluna · Plano ·
  Contrato · Situação · Vendido · Devido · Pago · Falta · Vencido · Últ.
  pagamento · Próx. vencimento, mais o ícone "Parcelas da aluna" (abre
  `/financeiro?aluna=ID`). Saiu "Líquido na conta" (coluna e o detalhe do
  cartão Pago). Situação sem o comentário de faixa ("Em atraso · há N
  dias"). **11 colunas não cabem em 1366px**: o usuário escolheu manter
  todas; o excedente rola para o lado com o nome fixo (cabe com o menu
  recolhido ou em telas a partir de ~1.500px).
  Ajuste do mesmo dia: **5 vendas sempre visíveis**, o restante na rolagem
  (cabeçalho fixo), com o mesmo `LimiteLinhas` da lista de vendas.
  Em tela baixa o congelamento da página (`data-tela-fixa`) espremia a
  tabela para 3 linhas; a página saiu do modo congelado: a tabela mantém as
  5 linhas e a página rola se faltar espaço.
- **Trocas de treino: abas reordenadas** (30/11/2026): Visão geral · Trocas.
  O menu abre em Visão geral (`prefixo: "/trocas"` mantém o destaque nas
  duas abas); os atalhos do Início continuam abrindo `/trocas` filtrado.
- **Visão geral → Trocas previstas** (30/11/2026): quadros Hoje · Esta
  semana · Próxima semana · Este mês, com a quantidade e a lista (nome →
  tela de troca da aluna; fase que será entregue, data e plano). Critério:
  próxima troca recalculada (RN-49) de contratos **ativos**; pausa e
  suspensão ficam fora (troca bloqueada), última fase fora (não há próxima),
  atrasadas fora (data já passou; estão no cartão "Troca atrasada"). Semana
  de segunda a domingo; "Este mês" = de hoje até o último dia do mês.
  **Confirmar:** no último dia do mês, "Este mês" fica só com hoje — se o
  usuário preferir "próximos 30 dias", trocar.
- **Cadastros e Parâmetros virou item único do menu** (30/11/2026): abre
  em Planos; Planos · Formas de pagamento · Motivos · Usuários são abas na
  barra superior (`AbasCadastros`). O item reconhece os quatro endereços
  (`prefixos` no item do menu, que também substituiu o antigo `prefixo`
  de Trocas e Financeiro). Em Motivos, as abas internas (saída, não
  fechamento, origens) ficaram na página (`AbasTela naPagina`). O grupo
  recolhível do menu não tem mais uso; ficou no código caso volte a haver
  categoria.
- **"Semana 7 e preparo" passou a se chamar "Próximas de vencer"**
  (30/11/2026) no filtro de Trocas, no cartão da Visão geral e no quadro do
  Início. Só o rótulo mudou: o recorte continua sendo Semana 7, material
  recebido e em montagem (RN-50). O estado da fase ("Semana 7") não mudou.
- **Início sem "A fazer hoje"** (30/11/2026): o bloco saiu das cinco
  categorias (Trocas, Contratos, Onboarding, Financeiro, Comercial); ficam
  os quadros de pendência. A frase "N demandas a fazer hoje" do topo e o
  Calendário continuam (o Calendário mostra as demandas de hoje no dia).
- **Início: categorias redefinidas** (30/11/2026), na ordem pedida (os
  quadros não são mais reordenados por gravidade):
  - Trocas de treino: Atrasadas · Próximas de vencer · Última fase do plano.
  - Contratos: Vencidos (vigência encerrada) · Renovação (última fase) ·
    Próximos do vencimento (vigência termina em até 60 dias).
  - Onboarding: saiu das Pendências (os prazos continuam no Calendário).
  - Financeiro: Parcelas vencidas · Vence esta semana (hoje até domingo) ·
    Vence este mês (hoje até o fim do mês). Saiu "Líquido a conferir".
  - Comercial: Total de vendas · Total faturado (valor vendido) · Total
    recebido (pela data do pagamento, principal + encargos − estornos, como
    no Fluxo de caixa), todos do mês do calendário. Saíram Calls da semana,
    Call sem desfecho e Sem retorno (as calls continuam no Calendário).
  - Saíram também "Entregas previstas em 7 dias" e "Pausa com retorno
    vencido" (a pausa vencida continua como pendência da aluna em Trocas).
  - Conferido: faturado e recebido de novembro batem com Financeiro → Vendas.
- **Dados fictícios no banco LOCAL** (pedido de 30/11/2026), por
  `scripts/dados-ficticios.ts`: 4 planos fictícios, 20 alunas, 21 contratos,
  11 leads, em todas as fases e com pagamentos em dia, atrasados e em
  aberto. Como nada se exclui (RN-86), **não sai mais desse banco**; para
  voltar ao banco limpo, restaurar `backups/antes-dados-ficticios-2026-11-30.dump`.
  **Nunca rodar o script em produção.** O histórico de auditoria mostra
  tudo como criado em 30/11/2026 (as datas de negócio é que variam).

## Indicadores de negócio — 30/09/2026 (aguardando aprovação)

- Nova aba **Indicadores → Negócio** (`/indicadores/negocio`), BRD seção 13
  "Painel de negócio", com o mesmo seletor de período (ano ou mês). Regras
  puras em `lib/regras/indicadores-negocio.ts` (9 testes).
- Taxa de renovação por plano — **pelo registro no período** (decisão de
  30/09): entre as renovações registradas e os contratos encerrados sem
  renovar no período, quantos renovaram. A renovação conta no plano do
  contrato renovado. **Rescisão não entra** na taxa (é saída antes do fim) —
  confirmar.
- Conversão da call (leads com call realizada no período) e por origem
  (leads que entraram no período). A taxa conta só quem teve desfecho;
  os em aberto aparecem à parte.
- Tempo de onboarding: do fechamento ao 1º treino, nas vendas novas com
  treino entregue no período (renovação fora); "onde trava" = média de dias
  até cada item do checklist.
- Novas, perdidas e carteira, mês a mês. **Perdidas** (decisão de 30/09):
  encerradas sem renovar, rescindidas e marcadas como abandono no mês.
  Renovação não é perda nem aluna nova. Carteira: contrato em andamento no
  último dia do mês, por aluna, fora quem estava em abandono.
- Motivos de saída: encerramentos sem renovação e rescisões pelo motivo
  (RN-08) e os abandonos marcados como grupo próprio.
- **Decisões sem regra no BRD — confirmar:** abandono que depois volta
  continua contando como perda no mês em que foi marcado (a carteira volta
  a incluí-la); aluna nova = venda que não é renovação (ex-aluna que volta
  com contrato novo conta como nova).
- As peças de período e cartão saíram da aba Vendas para
  `indicadores/componentes.tsx`, compartilhadas pelas abas.
- **Ainda fora:** partes do painel financeiro do BRD (faturamento do mês
  vendido × recebido × líquido, receita contratada em 6 meses, margem por
  plano após taxas).

## Abandono (RN-85) — 30/09/2026 (aguardando aprovação)

- Migration `abandonos` (plano aprovado em 30/09): uma linha por marcação,
  com data, justificativa e estado anterior; volta com data e justificativa.
  CHECKs, uma marcação aberta por contrato, triggers sem exclusão; na
  auditoria e no histórico do contrato.
- Na ficha do contrato: seção "Abandono" com **Marcar abandono** (em
  onboarding, ativo ou suspenso; pausado não) e **Registrar volta da aluna**.
  Permissão `gerir_alunas`, verificada no servidor.
- Decisões de 30/09: **reversível com justificativa** (volta ao estado
  anterior); **as trocas saem da fila e do calendário**. As parcelas seguem
  normais — cobrança e inadimplência continuam (RN-85). Vigência e fases
  **não** param (não é pausa).
- Contrato em abandono pode ser **encerrado** no fim da vigência (a
  marcação aberta fecha junto, como na suspensão).
- **Decisão sem regra no BRD — confirmar:** a data da marcação é o dia em
  que o abandono foi constatado, sem exigir que já tenham passado 30 dias
  do último contato (o sistema não registra interações com a aluna).

## Tela inicial — painel de pendências — 30/09/2026 (aprovada em 30/09)

- `/` deixa de ser provisória: quadros com as pendências do dia de todas as
  áreas (perfil único; BRD seção 13–14), em ordem de gravidade. Cada quadro:
  total, até 5 nomes com o detalhe e link para a lista já filtrada; clicar no
  nome abre a ficha e o "voltar" retorna ao Início.
- Quadros: trocas atrasadas; Semana 7 e preparo; entregas previstas em 7
  dias; contratos pedindo ação (vigência encerrada, última fase, pausa com
  retorno previsto vencido); onboarding (15+ dias e prontos para entregar);
  parcelas vencidas (valor); vencem em 7 dias (+ líquido a conferir);
  comercial (calls da semana, call sem desfecho, sem retorno).
- Só leitura, mesmas contas das telas de cada módulo; cada quadro respeita a
  permissão da área (RN-94).
- Ajuste pedido em 30/09: **pendências separadas por tema** — Trocas de
  treino, Contratos, Onboarding, Financeiro e Comercial, cada tema com título,
  total, link "Abrir" para o módulo e seus quadros (vermelhos primeiro; quadro
  sem pendência diz que está em dia). Quadros que misturavam assuntos foram
  divididos (ex.: vigência encerrada, renovação e pausa vencida; calls, sem
  desfecho e sem retorno; líquido a conferir virou quadro próprio).
- Ajuste pedido em 30/09: **"A fazer hoje" e Calendário.** Cada demanda com
  data vira um evento (`app/(sistema)/_inicio/dados.ts`): troca prevista,
  início da Semana 7, fim da vigência, retorno da pausa, prazo do treino
  inicial, onboarding 15 dias, vencimento de parcela e call.
  - Aba Pendências: cada tema abre com o bloco "A fazer hoje" = eventos do
    dia + os que já passaram e continuam por fazer (marcados "Atrasado").
    Início da Semana 7 é aviso: aparece só no próprio dia, não acumula.
  - Aba Calendário (`/?aba=calendario&mes=&dia=`): grade do mês (domingo a
    sábado), até 2 demandas por dia e "+N", setas de mês, botão Hoje; clicar
    no dia mostra a agenda dele. Hoje também lista as atrasadas. No celular
    a grade mostra só a contagem por dia.
  - Ajuste pedido em 30/09: **o calendário mostra toda a programação**
    cadastrada, não só a próxima demanda:
    - Trocas: todas até o fim da vigência, cada uma com a sua Semana 7
      (regra pura `trocasProjetadas`, com testes). A próxima é a recalculada;
      as seguintes supõem troca no prazo. Se a próxima já passou, as
      seguintes contam de hoje. A última avisa a renovação (RN-32). As já
      feitas aparecem em verde ("Treino inicial entregue", "Troca realizada").
    - Aluna ainda em onboarding com prazo do treino inicial: trocas e fim da
      vigência **estimados** a partir desse prazo (ou de hoje, se passou),
      marcados como estimativa. Sem prazo (checklist incompleto) não há data
      para projetar. A previsão original oficial continua gravada só na
      entrega do 1º treino.
    - Parcelas: todas, inclusive as pagas (em verde, "Parcela paga").
    - Contrato em pausa médica: sem trocas projetadas até o retorno (o
      relógio está parado, RN-84); aparece o retorno previsto. Contrato
      suspenso: trocas aparecem com o aviso de bloqueio e não entram no
      "A fazer hoje".
    - Legenda: vermelho atrasado, cinza previsto, verde feito.
    - Contratos encerrados não entram (só as parcelas deles).
- **Decisões sem regra no BRD — confirmar:** janela de 7 dias para
  "entregas previstas", "vencem" e "calls da semana"; quais pendências são
  vermelhas (atraso, vencido, vigência encerrada, pausa vencida, onboarding
  15+ dias).
- Painel de negócio (renovação, conversão, motivos de saída) fica para a aba
  de Indicadores.

## Comercial — 30/09/2026 (aprovado em 30/09)

- Migrations `comercial_leads` (tabelas `leads` e `interacoes_lead`, tipo
  `estado_lead`) e `origens_lead_mesma_estrutura` (coluna
  `exige_justificativa` na origem, sempre falsa, só para reaproveitar a tela).
  CHECKs: cadastro mínimo (RN-13), cada etapa com o que exige, Fechou ⇔
  contrato, Não fechou ⇔ motivo, desfecho com data; exclusão bloqueada.
- Tela `/comercial` (menu): funil com contagem por etapa, busca, paginada;
  ficha do lead com agendar/reagendar call (data e hora), call realizada,
  registrar contato, Fechou, Não fechou (motivo da lista; "Outro" exige
  justificativa), reabrir, editar, cancelar/reverter e histórico.
- **Fechou (RN-18):** abre o cadastro da aluna já preenchido com o lead e
  segue para a venda; ao registrar a venda o lead vira "Fechou", ligado à
  aluna e ao contrato. **Ex-aluna (RN-20):** lead vinculado ao cadastro
  anterior vai direto para a venda; ou escolhe-se uma aluna existente.
- **Origens de lead (RN-11):** terceira aba em Motivos (Cadastros e
  Parâmetros) — resolve a pendência antiga.
- Decisões de 30/09 (tomadas em 29/09): **"Sem retorno" conta só contato
  anotado** — 30 dias do último contato ou da entrada; calculado, sem rotina
  automática; um novo contato reativa. **Não fechou pode ser reaberto**
  (volta a Novo, com justificativa).
- Regra em `lib/regras/lead.ts` (3 testes).
- **Decisões sem regra no BRD — confirmar:**
  - Lead que fechou não pode ser cancelado (tem contrato; cancela-se o
    contrato, se for o caso). Depois do Fechou, a aluna vinculada não muda.
  - Datas (entrada, call realizada, contato, desfecho) não podem ser futuras;
    a call agendada pode.
  - Cancelar o registro do contrato não reabre o lead (fica para decidir).
- **Fica para o painel:** conversão da call e por origem (seção 13).
- **Corrigido junto (30/09):** o "Sair" às vezes deixava a sessão ativa. Causa:
  o middleware do Auth.js regravava o cookie de sessão a cada requisição, e
  os pré-carregamentos dos links do menu que respondiam depois do "Sair"
  ressuscitavam a sessão. Correção: o botão usa a rota do Auth.js
  (`/api/auth/signout`) e o `middleware.ts` passou a só LER o token
  (`getToken`), sem regravar o cookie. Efeito colateral aceito: a sessão
  expira 30 dias após o login, sem renovação automática. Verificado 3 vezes
  seguidas: cookie apagado e rota protegida volta a pedir login.

## Pausa médica — 29/09/2026 (aprovada em 29/09)

- Migration `pausas`: tabela `pausas` (início, previsão de retorno, motivo,
  fase em curso, retorno, dias) + `dias_pausados` no contrato e na fase.
  CHECKs: motivo, previsão depois do início, dias = retorno − início; uma
  pausa aberta por contrato; exclusão bloqueada.
- Na página de Trocas da aluna: "Pausa médica" (só contrato ativo) e
  "Registrar retorno da pausa"; aviso e histórico das pausas. Contrato fica
  "Pausado"; trocas bloqueadas; a aluna segue em Trocas marcada "Pausa médica".
- Enquanto pausado, o relógio da fase e a vigência param no início da pausa.
  No retorno, os dias somam ao fim da vigência e à próxima troca da fase em
  que a pausa aconteceu; o dia da fase desconta os dias pausados.
- Decisões de 29/09: **quem autoriza é o usuário que registra** (sem campo
  extra); **previsão original não muda**; **parcelas não mudam** (só treino e
  vigência congelam).
- Regras em `lib/regras/fases.ts` e `vigencia.ts` (+3 testes; 173 no total).
- **Decisões sem regra no BRD — confirmar:**
  - Pausa só para contrato ativo, com início não futuro e não anterior ao
    início da fase atual; retorno não anterior ao início.
  - Permissão: a de Trocas de treino (operação).
  - Previsão de retorno é informativa: o sistema não retorna sozinho.

## Renovação e encerramento — 29/09/2026 (aprovada em 29/09)

- Migration `renovacao_unica_viva`: o vínculo "contrato anterior" deixou de
  ser único na tabela toda; agora vale **uma renovação viva por contrato**
  (índice parcial, sem contar as canceladas) — renovação lançada por engano
  e cancelada não impede registrar a correta. Relação no Prisma virou lista
  (`renovacoes`).
- **Registrar renovação** (`/contratos/[id]/renovar`, também como atalho na
  última fase em Trocas de treino, RN-32): formulário de venda + data do 1º
  treino do contrato novo; plano atual pré-selecionado.
- Decisões de 29/09: **renovação sem onboarding** — nasce Ativa, com Fase 1 e
  previsão original na data do 1º treino; **o anterior é encerrado no
  registro**, como "Fim natural", nessa data (RN-33, RN-34); **encerrar sem
  renovar só a partir do fim da vigência** (RN-09), com motivo da lista
  (RN-08; "Outro" exige justificativa). Suspensão aberta termina junto.
- Ficha do contrato: seção "Vigência e renovação" (vigência, encerramento,
  links renovado por / renovação de, botões). Histórico mostra o motivo de
  saída pelo nome.
- Cancelar o registro de uma renovação reabre o anterior; reverter volta a
  encerrá-lo. Contrato já renovado só cancela depois da renovação. Fase 1 de
  renovação não pode ser cancelada (não há onboarding para voltar).
- **Decisões sem regra no BRD — confirmar:**
  - Data do 1º treino da renovação: não futura, não antes do fechamento e
    depois do início da fase atual do contrato anterior.
  - Só contrato **ativo** pode ser renovado (suspenso, não).
  - "Registrar renovação" aparece em qualquer momento da vigência na ficha do
    contrato; em Trocas de treino, só na última fase.
- **Pendente:** rescisão e arrependimento (seção 10) — **aguarda o usuário definir as tabelas de consumo (P-01)**, decisão de 29/09/2026; pausa médica.

## Financeiro — tela 3: inadimplência, suspensão e financeiro no contrato — 29/09/2026 (aprovada em 29/09)

- Migration `20260929174738_suspensoes`: tabela `suspensoes` (início, motivo,
  estado anterior, reativação e motivo). CHECKs de justificativa e período;
  uma suspensão aberta por contrato; exclusão bloqueada.
- Ficha do contrato ganhou a seção **Financeiro**: parcelas (com baixa e
  lançamentos), alerta por faixa de atraso, suspender/reativar e histórico
  das suspensões. **Líquido recebido (RN-26)** passou a mostrar a soma real.
- **Suspender (RN-68):** manual, com data e justificativa, oferecido só com
  parcela vencida há mais de 10 dias; contrato fica "Suspenso". **RN-69:**
  nada pausa nem prorroga. **Reativar (RN-70):** volta ao estado anterior.
- Decisões de 29/09: **reativar a qualquer momento, com justificativa**
  (avisa o vencido em aberto); **trocas e onboarding bloqueados durante a
  suspensão, com aviso** — a aluna continua nas filas (Trocas de treino ou
  Onboarding), marcada "Suspensa por inadimplência".
- Histórico do contrato inclui suspensões e reativações.
- **Decisões sem regra no BRD — confirmar:**
  - Só se suspende contrato ativo ou em onboarding.
  - A data da suspensão/reativação não pode ser futura; a reativação não
    pode ser anterior ao início da suspensão.

## Indicadores de alunas — 29/09/2026 (aprovada em 29/09)

- `/indicadores/alunas`, com abas Vendas | Alunas nos Indicadores.
- Carteira = contratos não cancelados em onboarding, ativos, pausados ou
  suspensos (encerrados, rescindidos e abandonados ficam fora).
- Quadros clicáveis: em carteira, ativas, em onboarding, Semana 7 e preparo,
  troca atrasada, última fase. Barras clicáveis: alunas ativas por fase,
  tempo de contrato (meses 1–3, 4–6, 7–9, 10–12) e próximas do fim da
  vigência (encerrada, até 30, 31–60, 61–90 dias). Cada clique filtra a
  lista "quem são" (fase + situação, barra da vigência com mês X de N, data
  de término e dias restantes); clicar na aluna abre as trocas de treino e o
  "voltar" retorna ao recorte.
- Regra em `lib/regras/vigencia.ts` (3 testes).
- **Decisões sem regra no BRD — confirmar:**
  - Janelas de vencimento: 30 / 60 / 90 dias até o fim da vigência.
  - Mês do contrato conta em meses de calendário desde o 1º treino.
  - Vigência encerrada no próprio dia do fim (mesma leitura das Trocas).
  - Lista ordenada por quem está mais perto do fim da vigência.

## Indicadores de vendas — 29/09/2026 (aprovada em 29/09)

- **Ordem alterada a pedido (29/09):** o CLAUDE.md põe "Painel e indicadores"
  por último (etapa 7); esta tela de vendas foi antecipada.
- `/indicadores` (menu "Indicadores", permissão `ver_indicadores`). Período:
  ano (setas) e, opcionalmente, um mês; comparação com o período anterior
  (ano anterior ou mês anterior).
- Quadros: vendas (novas × renovações, RN-33), valor vendido (RN-24), ticket
  médio, descontos em relação ao padrão do plano + pago pela aluna e
  acréscimo de taxas/juros (RN-25).
- Tabelas: por plano (qtd, valor, ticket, participação); por forma de
  pagamento (usos, valor, média de parcelas, **taxa média** do líquido
  conferido — RN-63, "qual forma vale incentivar"); por UF da aluna. Gráfico
  do valor vendido por mês na visão anual.
- Regras em `lib/regras/indicadores-vendas.ts` (10 testes).
- **Decisões sem regra no BRD — confirmar:**
  - Período pela **data de fechamento**; vendas com registro cancelado não
    entram.
  - Plano pelo nome congelado na venda (RN-05).
  - Por forma: cada parte do pagamento conta como um uso; o valor é o da
    parte (soma = pago pela aluna, não o vendido).
  - Aluna fora do Brasil aparece como "Exterior" no recorte por UF.
- **Depende de módulos futuros:** conversão e origem do lead (Comercial);
  renovações (hoje 0 — falta a tela de renovação, RN-33).

## Financeiro — tela 2: fluxo de caixa anual + por aluna — 29/09/2026 (aprovada em 29/09)

- `/financeiro/fluxo`, com abas Parcelas | Fluxo de caixa. Ano atual por
  padrão; setas para os anos com dados (de vendas e vencimentos).
- Decisões de 29/09: **só entradas** (despesas/saídas ficam para uma etapa
  futura, fora do BRD); **visão anual, jan–dez, alternando entre anos**.
- Indicadores do ano: vendido (fechamento), recebido líquido (com bruto,
  taxas e a conferir), a receber, vencido em aberto (link para Vencidas).
- Gráfico mensal empilhado (Recharts): líquido, a conferir, a receber,
  vencido — cores de situação fixas; legenda, dica ao passar o mouse e a
  tabela mês a mês com os mesmos números (e total do ano).
- Regras em `lib/regras/fluxo.ts` (6 testes; 153 no total).
- **Decisões sem regra no BRD — confirmar:**
  - Recebido e líquido pela **data do pagamento**; esperado, a receber e
    vencido pelo **vencimento** das parcelas.
  - Estornos saem do caixa **no mês em que acontecem** (o mês pode ficar
    negativo), com a taxa correspondente devolvida junto.
  - Entrada quitada na origem sem líquido conferido aparece como "a
    conferir" e não entra no líquido nem nas taxas.
- **Adiado:** saídas/despesas no fluxo; repasse real da operadora do
  cartão (hoje a entrada conta na data da venda).
- Pedidos de 29/09 (mesma tela):
  - **Clicar no mês** abre `/financeiro/fluxo/[ano]/[mes]`: resumo do mês (os
    mesmos números da linha) e três listas paginadas — recebimentos (pela
    data, com motivo dos estornos), parcelas com vencimento no mês (com
    baixa ali mesmo) e vendas fechadas.
  - **Aba "Por aluna"** (`/financeiro/alunas`): uma linha por venda — vendido,
    devido, pago, falta, vencido (com nº de parcelas, dias e faixa), último
    pagamento, próximo vencimento, líquido na conta, estado do contrato;
    filtros em atraso / em dia / quitadas; atalhos para as parcelas e o
    contrato. Regra em `lib/regras/resumo-financeiro.ts` (4 testes).
  - **Decisões — confirmar:** uma linha por **venda**, não por aluna (aluna
    com renovação aparece duas vezes); "último pagamento" ignora baixas
    estornadas; "devido" inclui cobranças de estorno (RN-71).
  - O "voltar" da ficha do contrato agora também retorna ao Financeiro.

## Financeiro — tela 1: lista de parcelas — 29/09/2026 (aprovada em 29/09)

- Migration `20260929144531_financeiro_parcelas`: `parcelas` e `recebimentos`
  (tipos `tipo_parcela` e `tipo_recebimento`). CHECKs: valores positivos,
  numeração, estorno com justificativa e ligado à baixa (um por baixa), baixa
  manual com líquido; exclusão bloqueada. Contratos existentes ganharam as
  parcelas na migration.
- Regras em `lib/regras/parcelas.ts` (13 testes; 147 no total): geração,
  vencimentos mensais, saldo, faixas de atraso (RN-67 a RN-70), encargos.
- A venda gera as parcelas de cada parte; na edição, parte alterada sem
  movimento tem as parcelas refeitas (antigas canceladas com o motivo); com
  baixa, é preciso estornar antes. Cancelar o registro exige estornar as
  baixas; reverter o cancelamento restaura parcelas e recebimentos.
- Tela `/financeiro` (menu): resumo (vencido, vence em 7 dias, líquido a
  conferir), filtros, busca, paginada; baixa (parcial, encargos opcionais
  com sugestão, líquido), lançamentos da parcela, estorno (RN-72),
  conferência do líquido (RN-63), estorno da operadora (RN-71). A 1ª baixa
  preenche a data do 1º pagamento, se vazia. Histórico do contrato inclui
  parcelas e recebimentos (com o motivo dos estornos).
- Decisões de 29/09: **quitada na origem nasce paga**, líquido a conferir;
  **cartão recorrente com baixa manual**, como boleto; **encargos opcionais**
  (sugeridos sobre o saldo em aberto; o valor cobrado é informado na baixa);
  **RN-71 com multa informada na hora**.
- **Decisões sem regra no BRD — confirmar:**
  - Centavos da divisão vão para a última parcela.
  - "Vencendo" = vence hoje ou nos próximos 7 dias (âmbar).
  - Faixas: 1–10 dias "cobrar"; 11–45 "passível de suspensão"; 46+
    "passível de cobrança judicial".
  - Estorno anula a baixa inteira (não há estorno parcial); estorno não se
    estorna.
  - Estorno da operadora só em formas cujo código começa com "cartao"; a
    parcela original continua paga e a dívida vai para a cobrança nova.
  - A lista calcula a situação em memória (como Onboarding e Trocas).
- **Próximas telas:** Financeiro na ficha do contrato (parcelas + líquido
  recebido); inadimplência e suspensão (RN-68 a RN-70).
- Corrigido: consultas em paralelo dentro de transação nas ações de fases
  (passaram a ser sequenciais).
- **Investigar:** o log do servidor de teste ainda mostra, uma vez em todas as
  baterias, o aviso do driver `pg` "client.query() when the client is already
  executing a query" (depreciação no pg@9). Sem efeito nos resultados.

## Fases de treino — Trocas de treino (lista + página da aluna) — 29/09/2026 (aprovado em 29/09)

- Ajuste de 29/09: a lista de Trocas mostra **todas as fases do plano**
  (duração ÷ intervalo: 7 no de 12 meses, 4 no de 6), mesmo que a previsão
  original não esteja gravada — nesse caso a prevista aparece "—", sem
  inventar data. A falta de colunas vista na tela vinha de um cenário de teste
  montado sem a previsão; os cenários agora gravam a previsão como a entrega
  real faz.

- Migration `20260929132548_fases_treino`: `fases_treino`, `fases_previsao_original`,
  `ajustes_fase`, `avaliacoes_posturais`. Número único por contrato entre as
  não canceladas; datas dos itens não anteriores ao início da fase (CHECK);
  previsão original só aceita cancelamento (trigger); exclusão bloqueada.
  Contratos já ativos ganharam a Fase 1 e a previsão original na migration.
- A entrega da fase N é o `data_inicio` da N+1, gravado uma vez só (RN-49).
  Fim previsto e Semana 7 são calculados do início (`lib/regras/fases.ts`,
  18 testes; 134 no total).
- Entrega do treino inicial agora abre a Fase 1 e grava a previsão original
  (RN-40, RN-45).
- Na ficha: fase atual com situação, Semana 7, próxima troca recalculada ×
  original; fotos, anamnese, montagem, dieta; entrega (com call); ajustes;
  avaliações com saldo; observações; correção de data com justificativa;
  cancelar fase. Fases anteriores recolhidas; tabela original × realizada.
- Decisões de 29/09: **última fase curta** (12 meses = 7 fases; 6 meses = 4);
  **a análise postural do onboarding conta como a 1ª avaliação**; **entrega
  sem fotos/anamnese permitida com aviso**; **última fase mostra
  renovação**, sem Semana 7/Atrasada.
- Corrigido no histórico: eventos de criação de registros-filho de tabelas
  diferentes com o mesmo id se sobrescreviam (chave sem a tabela).
- **Decisões sem regra no BRD — confirmar:**
  - Semana 7 = 14 dias antes do fim da fase (dia 42 com 8 semanas); vale
    para qualquer intervalo.
  - No dia 56 aparece "Atrasada — venceu hoje"; no dia 57, "há 1 dia".
  - Vigência termina em 1º treino + duração (29/09/2026 + 12 meses =
    29/09/2027). Entrega nessa data ou depois não abre fase nova.
  - A call da entrega fica na fase que ela abriu (Fase 1: no onboarding).
  - Só a fase mais recente pode ser cancelada; cancelar a Fase 1 desfaz a
    entrega do treino inicial (contrato volta para Em onboarding).
  - Corrigir a data do 1º treino regrava a previsão original (a anterior
    fica cancelada com a justificativa).
  - Ajustes e avaliações de uma fase cancelada são cancelados junto.
  - Fase cancelada não tem "reverter": registra-se de novo.
- **Tela 2, Trocas de treino (`/trocas`, no menu), pedida em 29/09:** toda aluna com
  treino em andamento, uma coluna por fase com a data prevista na origem e a
  data em que o treino foi de fato trocado; a próxima troca recalculada na cor
  da situação. Atrasadas no topo, filtros por situação, busca, paginada. Ao
  concluir o onboarding a aluna sai do quadro de Onboarding e entra aqui
  (aviso com atalho "Ver"). A ficha aberta daqui volta para cá.
- Ajuste pedido em 29/09: as fases saíram da ficha do contrato e ganharam
  página própria em Trocas de treino (`/trocas/[id]`), aberta ao clicar na
  aluna. A fase atual mostra as **etapas da troca** em ordem (Semana 7 →
  fotos → anamnese → montagem → entrega). O contrato mostra só um resumo com
  "Abrir trocas de treino"; o histórico continua único (o do contrato).
- A tela calcula a situação em memória para ordenar (como o Onboarding):
  revisar se passar de algumas centenas de contratos ativos.
- **Pendente:** encerramento/renovação do contrato no fim da vigência
  (RN-33, RN-34) — hoje só o alerta aparece. Pausa (RN-83, RN-84) recalculará
  as datas quando existir.

## Onboarding — 28/09/2026 (aprovado em 29/09; decisões sem regra no BRD confirmadas)

- Migration `20260928185603_onboarding`: tabela `onboardings` (1 por
  contrato), com as datas dos 4 itens, prazo de entrega gravado e data da
  call. CHECK: há prazo ⇔ os 4 itens estão concluídos. Contratos antigos
  ganham o checklist na migration.
- Decisões de 28/09: **P-04 — só feriados nacionais**; dias parado contam
  **desde o último avanço**; entrega do treino inicial **pode ser
  registrada com item pendente, com aviso** (RN-44).
- Regras novas em `lib/regras` com teste: dias úteis (feriados nacionais)
  e situação do onboarding — 116 testes no total.
- Telas: **fila `/onboarding`** (item travando e há quantos dias, prazo,
  atraso; pendências 15+ dias no topo) e **checklist na ficha do
  contrato** (marcar/alterar/desmarcar item, registrar entrega do treino
  inicial com a call). A entrega passa o contrato para Ativo e grava a data
  do 1º treino (RN-31, RN-40). Histórico do contrato inclui o onboarding.
- Testado em navegador real: 26 verificações novas; as outras sete
  baterias repetidas sem falha.
- **Decisões sem regra no BRD — confirmar:**
  - "Nacionais" = os 9 feriados de lei federal (20/11 desde 2024).
    **Carnaval, Sexta-feira Santa e Corpus Christi não contam** (ponto
    facultativo ou municipal). Para incluir, é uma linha em
    `lib/regras/dias-uteis.ts`.
  - Conclusão de item e entrega **não podem ser anteriores ao fechamento
    da venda** nem futuras.
  - Depois da entrega, o checklist fica travado (RN-40: a entrega encerra
    o onboarding).
  - Data da call de entrega é opcional na entrega (fica em branco se não
    houve); só é aceita se o plano inclui call.
- **Pendente para o módulo de Fases:** abrir a Fase 1 a partir da data do
  1º treino (RN-45) — contratos já entregues entram na Fase 1 pela data
  gravada; corrigir data de entrega já registrada exige justificativa
  (RN-58, a coluna `justificativa` da auditoria já existe); desfazer uma
  entrega registrada por engano ainda não tem tela.
- A fila calcula a situação em memória para ordenar (depende de dias
  úteis). Carrega só contratos em onboarding — poucos por vez; revisar se
  algum dia passar de algumas centenas simultâneos.
- Ajuste pedido em 28/09: a ficha do contrato aberta pela fila **volta
  para a fila** (com filtro, busca e página), inclusive passando pela
  edição da venda. A origem vai no endereço (`?voltar=`) e só aceita
  caminhos internos conhecidos (`lib/retorno.ts`); sem origem, volta para
  a ficha da aluna, como antes.
- Ajuste pedido em 29/09: a fila mostra **a situação de cada um dos 4
  itens** por aluna (✓ verde com o dia da conclusão, ou "Pendente"). Na
  tela larga, uma coluna por item; no celular e em telas médias, cartões
  com os 4 itens. A data completa aparece ao passar o mouse.

## Tela 7 — 28/09/2026 · Nova venda (contrato) (aprovada)

- Feito: nova venda em página própria a partir da ficha da aluna
  (`/alunas/[id]/contratos/novo`); ficha do contrato (`/contratos/[id]`);
  edição da venda (`/contratos/[id]/editar`); cancelar registro (RN-35)
  e reverter. Ficha da aluna ganhou "Registrar venda" e links para os
  contratos.
- Plano e formas congelados na venda (RN-05; decisão de 28/09) —
  verificado alterando plano e forma depois: o contrato não muda.
- `lib/regras/valores.ts`: os três valores e os dois relógios com tipos
  distintos; trocar um pelo outro não compila (teste de tipo incluso).
  81 testes de regras no total.
- **Camada de auditoria**: tudo o que uma ação grava dentro de
  `banco.transacao` passa a ter o mesmo `operacao_id` e o mesmo instante
  (`criado_em`, `alterado_em`, `data_hora`) — o histórico mostra uma ação
  como um evento só. Verificação direta da auditoria repetida: passa.
- Histórico do contrato inclui as partes do pagamento (RN-89: um único
  botão), identificadas pela forma: "Pagamento (Boleto) · Valor".
- Testado em navegador real: 29 verificações novas; as outras seis
  baterias repetidas sem falha.
- **Decisões sem regra no BRD — confirmar:**
  - **Motivo da alteração obrigatório ao editar uma venda** (gravado na
    auditoria). Mais rígido que o BRD, que só exige justificativa para
    valor diferente do padrão (RN-24).
  - Data de fechamento e do 1º pagamento **não podem ser futuras**; o 1º
    vencimento de cada parte pode.
  - O **plano não muda** depois da venda: para trocar, cancela-se o
    registro e registra-se nova venda.
  - Pago pela aluna **abaixo** do valor vendido é permitido, com aviso
    (âmbar) — o BRD só fala do caso acima (RN-25).
  - Parte retirada na edição é cancelada (RN-86) com o motivo; se a forma
    de uma parte muda, a quitação é recongelada pela forma nova.
  - Limites de digitação: até 10 partes, até 60 parcelas por parte.
- **Fica para os próximos módulos:** mudanças de estado (ativar na entrega
  do treino — Fases; suspensão, rescisão, renovação, encerramento —
  Financeiro/Rescisão); parcelas geradas a partir das partes (Financeiro);
  valor líquido (Financeiro, RN-63); preencher a data do 1º pagamento na
  primeira baixa, se estiver vazia.
- Não há listagem geral de contratos (só na ficha da aluna). Criar quando
  algum painel precisar (ex.: renovações, inadimplência).

## Tela 6 — 28/09/2026 · Alunas (aprovada)

- Feito: lista (busca por nome ou CPF, cadastradas/canceladas, contrato
  atual com estado), cadastro, ficha em página própria (`/alunas/[id]`),
  edição, histórico, cancelar cadastro. "Alunas" fica no menu principal,
  fora de Cadastros e Parâmetros (uso diário).
- RN-22: ao sair do campo CPF, o sistema avisa se a aluna já existe e
  oferece a ficha dela; o servidor recusa CPF repetido.
- RN-95: a lista mostra CPF mascarado (`***.***.247-25`) e não mostra
  e-mail nem WhatsApp; esses ficam só na ficha.
- Regras novas em `lib/regras` com teste: CPF (dígito verificador) e
  WhatsApp (normalização) — 60 testes no total.
- País: lista fixa dos 249 códigos ISO com nome em português
  (`lib/paises.ts`), guardada como código de 2 letras.
- Datas de calendário (`@db.Date`) formatadas sem fuso
  (`formatarDiaCalendario`): em São Paulo, meia-noite UTC cairia no dia
  anterior.
- Testado em navegador real: 30 verificações novas; as outras cinco
  baterias repetidas sem falha.
- **Decisões sem regra no BRD — confirmar:**
  - WhatsApp no Brasil aceita só DDD + número (o sistema acrescenta 55);
    **fora do Brasil exige o "+" com o código do país**.
  - **Não se cancela o cadastro de aluna com contrato não cancelado.**
  - CPF pode ser corrigido na edição (auditado).
- ~~CPF de cadastro cancelado bloqueado para sempre~~ — resolvido com
  "Reverter cancelamento" (abaixo).

### Ajustes de 28/09/2026 (pedido após a Tela 6)

- Migration `20260928174516_alunas_endereco_nascimento_justificativa`.
- **Aluna ganha data de nascimento, estado e cidade — obrigatórios.** Idade
  calculada na ficha (nunca gravada). No Brasil: UF da lista e município
  da lista oficial do IBGE (código + nome oficial, conferidos no servidor);
  no exterior: estado/província e cidade em texto.
- Lista do IBGE baixada em 28/09/2026 (5.571 municípios) e fixada em
  `lib/dados/municipios-ibge.json`. **Município novo criado pelo IBGE
  depois dessa data não aparece** até atualizar o arquivo.
- **Reverter cancelamento em todos os cadastros** (alunas, usuários,
  planos, formas de pagamento, motivos), com justificativa obrigatória.
  Bloqueado quando outro registro válido já usa o mesmo nome.
- **Auditoria ganhou a coluna `justificativa`**: operações que exigem
  motivo gravam o texto junto com as alterações (`banco.transacao(fn, {
  justificativa })`). Pronto para a RN-58 (data retroativa de fase).
- Histórico mostra "Reversão de cancelamento" e a justificativa de cada
  evento, quando houver.
- Testes: 76 de regras (novas: datas e idade); navegador — reversão
  testada em Alunas, Planos (com conflito de nome) e Usuários. Em Formas
  de pagamento e Motivos a reversão usa o mesmo código compartilhado,
  **sem roteiro de navegador próprio**.
- Reverter um usuário (ou reativá-lo) revalida a sessão que ainda estiver
  guardada no navegador — mesmo ponto da decisão pendente sobre sessões
  (Tela 5).
- **Cadastro e edição da aluna em página própria** (`/alunas/nova`,
  `/alunas/[id]/editar`), não mais em janela — pedido de 28/09/2026. Ao
  salvar, vai para a ficha. Os cadastros de parâmetros (planos, formas,
  motivos, usuários) continuam em janela; mudar se for pedido.

## Alunas + Contratos — schema (28/09/2026, aplicado)

- Migration `20260928171638_alunas_contratos`: tabelas `alunas`,
  `contratos`, `contrato_condicoes_pagamento` e o tipo `estado_contrato`.
  Regras no banco verificadas em banco descartável (26 verificações).
- Decisões de 28/09:
  - Escopo desta etapa: cadastro da aluna, registro da venda, edição com
    auditoria, ficha da aluna com contratos, cancelar registro. Mudanças
    de estado (ativar, pausa, suspensão, rescisão, encerramento,
    renovação) ficam para Fases, Financeiro e Rescisão.
  - **Valor líquido (RN-26)** não é pedido na venda: fica em cada
    lançamento do Financeiro (RN-63); o contrato mostra a soma.
  - **Condição de pagamento é uma lista de partes** (ex.: entrada no Pix +
    restante no boleto). **Valor pago pela aluna (RN-25) = soma das partes.**
  - **Quitação na origem congelada em cada parte**, no momento da venda —
    resolve a pendência da Tela 3 (mudar a forma depois não afeta vendas
    feitas).
  - **Data do primeiro pagamento (RN-27)**: informada na venda quando algo
    é pago no ato (entrada, à vista, cartão); senão fica em branco como
    pendência (RN-93) até a baixa da primeira parcela no Financeiro.
    Corrigível à mão, com auditoria.
  - Toda aluna tem CPF (inclusive no exterior).
  - Na tela, o estado `cancelado_rescisao` aparece como **"Rescindido"**,
    para não confundir com cancelar o registro (RN-35).
- **Fica para o Financeiro:** conferir, na baixa, se a data do primeiro
  pagamento do contrato está vazia e preenchê-la.
- **Validação que só a aplicação faz** (o CHECK não alcança outra tabela):
  justificativa obrigatória quando o motivo de saída "exige justificativa".

## Tela 5 — 28/09/2026 · Usuários + troca de senha (aprovada)

- Migration `20260928153822_usuarios_senha_temporaria`: coluna
  `troca_senha_obrigatoria` em `usuarios` (+ CHECK para a conta sistema).
- Senha temporária gerada pelo sistema (12 caracteres, sem ambíguos,
  aleatoriedade criptográfica), mostrada uma única vez; no banco só o hash.
  Sem prazo de validade (decisão de 28/09). Enquanto não trocada, o
  usuário só acessa `/trocar-senha` — verificado no servidor.
- Senha escolhida: mínimo de 8 caracteres, diferente da atual/temporária.
- Troca voluntária da própria senha pelo ícone de chave no rodapé do menu
  (exige a senha atual).
- Proteções: ninguém inativa/cancela nem redefine a própria conta pela
  ficha; o servidor recusa inativar o último administrador ativo (com o
  perfil único essa situação não é alcançável pela tela — a regra fica
  para quando houver outros perfis).
- Categoria **Cadastros e Parâmetros** criada no menu (Planos, Formas de
  pagamento, Motivos, Usuários), recolhível; o título das telas mostra a
  categoria.
- Testado em navegador real: 37 verificações novas; as outras quatro
  baterias repetidas sem falha.
- **Resolvido em 30/11/2026 (ver "Rodada de validação"). Era: decisão pendente — sessões:** inativar corta o acesso na hora, mas a
  sessão guardada no navegador não é encerrada; se o usuário for
  reativado, volta sem precisar entrar de novo. Mesmo caso ao redefinir a
  senha: a sessão aberta continua, mas é levada à troca de senha. Encerrar
  sessões de verdade exige uma coluna "sessões válidas desde" em
  `usuarios` (nova migration). Decidir se vale antes da produção.
- A senha temporária não vai por e-mail/WhatsApp automaticamente: quem
  cadastra repassa. Integração de envio fica fora desta versão.

## Tela 4 — 28/09/2026 · Motivos (aprovada)

- Feito: uma tela com duas abas — motivos de saída (RN-08) e de não
  fechamento (RN-10) —, cada aba sobre sua própria tabela. A aba fica na
  URL (`?tipo=nao_fechamento`); busca, filtros e paginação a preservam.
- Campos: nome, "exige justificativa" (no seed, só "Outro"), código
  interno gerado do nome e ordem de exibição (novos no fim).
- Testado em navegador real: 18 verificações novas (inclui gravação na
  tabela certa e listas independentes); Formas, Planos e entrada
  repetidos sem falha.
- **Decisão sem regra no BRD — confirmar:** é permitido **cadastrar
  motivos novos** e mudar "exige justificativa". O BRD fala em "lista
  fechada" no sentido de escolher de uma lista, não de texto livre; se a
  intenção for travar a lista, basta retirar o botão "Novo motivo".
- **Efeito em indicadores:** motivo novo cria uma categoria nova no
  indicador de motivos de saída (seção 13). Motivo inativado continua
  válido nos registros antigos.
- **Origens de lead (RN-11)** ainda não têm tela. Mesma estrutura dos
  motivos; pode virar uma terceira aba ou entrar junto com o módulo
  Comercial.

## Tela 3 — 28/09/2026 · Formas de pagamento (aprovada)

- Feito: mesma estrutura de Planos. Quitação na origem obrigatória, sem
  opção pré-marcada, com explicação do efeito no financeiro (RN-60, RN-61)
  e aviso ao mudar numa edição.
- Código interno gerado do nome na criação e nunca alterado; único mesmo
  entre canceladas (`link_de_pagamento`, `link_de_pagamento_2`).
- Peças comuns extraídas de Planos para `components/cadastro` e
  `lib/cadastro` (ficha, confirmações, filtros, etiqueta de situação,
  cabeçalho ordenável, justificativa). Planos passou a usá-las e continua
  passando nos seus testes.
- Testado em navegador real: 21 verificações novas; Planos (36) e entrada
  (16) repetidos sem falha.
- **Para decidir no módulo Financeiro:**
  - Mudar a quitação na origem de uma forma **já usada em vendas**: hoje é
    permitido (com aviso). Quando houver contratos, decidir se o contrato
    guarda o comportamento do momento da venda (como o plano, RN-05) ou se
    a mudança deve ser bloqueada.
  - Cartão recorrente (RN-62) continua sem atributo próprio de "baixa
    esperada automática" (ver item da Sessão 1).
- **Reordenar** as formas de pagamento não tem tela: novas entram no fim.
  Construir se a ordem de exibição na venda incomodar.

## Tela 2 — 28/09/2026 · Planos (aprovada)

- Feito: listagem paginada (20 por página) com busca, filtro de situação,
  ordenação no servidor e contador; cartões no celular; cadastro, edição,
  inativar/reativar, cancelar com justificativa; histórico por registro.
- Componentes reaproveitáveis criados: `Paginacao`, `lib/listagem.ts`,
  `HistoricoRegistro` + `lib/historico` (cada tabela declara seus campos
  em `lib/historico/campos.ts`), variantes de cor do `Badge` (seção 14).
- `lib/regras/moeda.ts` lê "4.800,00" sem passar por `number` — 30 testes.
- Testado em navegador real: 36 verificações (validação, nome repetido,
  ordenação, busca, paginação com 28 planos, histórico em R$, auditoria no
  banco, celular, alvo de 44px).
- **Decisões tomadas sem regra no BRD — confirmar:**
  - **Reativar** plano inativado é permitido (auditado).
  - **Nome de plano único** entre planos não cancelados, sem diferenciar
    maiúsculas/minúsculas.
  - Limites de digitação: duração 1–120 meses, troca 1–52 semanas,
    avaliações 0–20, fotos 0–50, valor até R$ 99.999.999,99.
  - Plano cancelado não pode ser editado nem reativado.
- TanStack Table instalado na **v9** (estável atual; API diferente da v8
  que a maioria dos exemplos na internet usa).
- A busca por nome usa `ILIKE` sem índice: irrelevante para dezenas de
  planos. Revisar se alguma listagem grande (alunas) precisar de busca
  textual — nesse caso, índice trigram (`pg_trgm`).

## Tela 1 — 28/09/2026 · Entrar + estrutura base (aprovada)

- Feito: tela `/entrar`, menu lateral (computador) e recolhível (celular),
  sair, página inicial provisória, página 404 em português, componentes
  padrão `CabecalhoPagina` e `EstadoVazio`.
- Testado em navegador real (Chrome headless), 20 verificações: validação,
  mensagem genérica de erro, registro de acesso (RN-90), destino preservado,
  redirecionamento externo barrado, usuário inativado com sessão aberta,
  alvo de 44px e ausência de rolagem horizontal no celular.
- **Banco descartável `gestao_zm_teste_telas`** (usuário `admin@teste.local`)
  foi criado para os testes. Pode ser removido após a aprovação.
- **Os testes de navegador não estão no repositório** (ficaram na pasta
  temporária da sessão). Decidir se o projeto passa a ter testes de
  ponta a ponta — o CLAUDE.md hoje restringe testes a `lib/regras`.
- Página inicial é provisória: o painel de pendências (seção 14 do BRD)
  a substitui quando houver dado real.
- ~~Esqueci minha senha~~ — resolvido na Tela 5: um administrador redefine a
  senha de outro. **Continua pendente** o caso de o único administrador
  esquecer a própria senha: exige acesso ao servidor. Manter sempre dois
  administradores ativos evita o problema.

---

## Sessão 1 — 25 a 27/09/2026 · Inicialização e cadastros base

### Estado ao fim da sessão

- Migration `20260925000000_cadastros_base` aplicada no PostgreSQL local.
- Seed aplicado: 8 formas de pagamento, 9 motivos de saída, 6 motivos de
  não fechamento, 5 origens de lead e a conta técnica `sistema`.
- Camada de auditoria verificada contra banco real (30 verificações, em
  banco descartável). A verificação encontrou e corrigiu um defeito: o CHECK
  de cancelamento aceitava justificativa nula (`NULL` em CHECK passa).

### Pendente para começar a usar

- **Administrador inicial.** Preencher `SEED_ADMIN_NOME`, `SEED_ADMIN_EMAIL`
  e `SEED_ADMIN_SENHA` no `.env` e rodar `pnpm db:seed`.
- **Planos (RN-02).** Não estão no seed por decisão (27/09): cadastrar os
  quatro planos vigentes pela tela de Planos no banco real.

### Decisões tomadas nesta sessão

- **PostgreSQL no lugar de MySQL** (25/09). CLAUDE.md atualizado;
  **o BRD (seções 16 e 17) ainda cita MySQL 8 e `mysqldump`.**
- **Perfil único `administrador`, com acesso total** (27/09). Diverge da
  seção 2 do BRD (perfis A, B e C). O enum aceita novos valores sem refazer
  tabela; `lib/auth/permissoes.ts` já tem a estrutura para restringir.
  O BRD pedia o Perfil C "previsto no banco desde o início" — hoje não está.
- **Campo `bonus` no plano** (texto opcional), preenchido no cadastro (RN-02).
- A extension **recusa** `delete` (RN-86); tabela `registros_acesso` (RN-90);
  conta técnica `sistema` como autora do seed e de automações.
- Além da extension: **triggers** que impedem DELETE/TRUNCATE em todas as
  tabelas e UPDATE em `auditoria`/`registros_acesso`, e **CHECKs** de
  consistência dos blocos de autoria e cancelamento.

### Para decidir no módulo correspondente

- **Cartão recorrente (RN-62)**: "baixa esperada automática" não se distingue
  do boleto só com `quitacao_na_origem`. Decidir no módulo Financeiro.
- **Plano com duração diferente de 6 ou 12 meses** não tem tabela de consumo
  (RN-74, RN-75). Decidir no módulo Rescisão se a duração vira lista fechada
  ou se a tabela passa a ser cadastrável.

### Técnico

- **PostgreSQL local é portátil** (`%LOCALAPPDATA%\pgsql-portatil`), sem
  serviço: após reiniciar a máquina, `pnpm db:iniciar`.
- **Cluster criado com ICU `pt-BR`**. Criar o banco de produção com a mesma
  ordenação, ou a ordem alfabética muda entre ambientes.
- **Proteção contra tentativa repetida de senha**: o BRD pede registro de
  falha, não bloqueio. Avaliar antes da produção.
- **Duração da sessão**: padrão do Auth.js (30 dias). Definir se deve ser menor.
- **`next-auth` v5 ainda é beta** (5.0.0-beta.32), fixado na versão exata.
- **Prisma fixado em 7.10.0**: a tag `latest` do npm apontava para 8.0.0-rc.
- **Auditoria de Decimal** grava sem zeros à direita (`3200`, `3200.1`). A
  tela de histórico deve formatar como moeda ao exibir.
- **Produção**, quando chegar a hora:
  - usuário do PostgreSQL da aplicação **sem** DELETE/TRUNCATE (terceira
    barreira da RN-86); migrations com outro usuário;
  - `TZ=America/Sao_Paulo` no ambiente do PM2;
  - backup diário com `pg_dump`;
  - `AUTH_URL` e `AUTH_SECRET` próprios de produção.
- **Bibliotecas ainda não instaladas**: TanStack Table, Recharts, React Hook
  Form. Entram com a primeira tela que as usar.
- **Verificação da auditoria como script permanente**: a de hoje foi pontual.
  O CLAUDE.md restringe testes a `lib/regras`; decidir se a auditoria ganha
  um teste de integração (ou script `pnpm verificar:auditoria`) no repositório.
- **Node local 24 × produção 22 LTS.** `engines` exige >= 22.
- **Repositório git** ainda não inicializado.
