# Sistema de Gestão — Consultoria Online Método ZM

Documento de Requisitos de Negócio (BRD) · Fases 1 a 3 da metodologia

2026-09-19 · @Someone

## 1. Visão geral e objetivo

Sistema interno de gestão da consultoria online de personal training (Método ZM), operado por duas pessoas: Amanda (gestão operacional) e o administrador (financeiro e administrativo).

**Problema que resolve.** Hoje o processo vive em três planilhas separadas — vendas, pagamentos e troca de treino — com conferência manual em extrato bancário. Com 31 alunas ativas o controle já escapa; a meta é 100. Duas dores concentram o custo:

1. **O relógio da troca de treino é da aluna, não da empresa.** A aluna tem a obrigação de avisar que chegou na semana 7. Quando ela não avisa, o treino vence, o MFIT fecha o acesso, e a empresa descobre tarde.
2. **O financeiro não tem fonte única.** A informação está dividida entre extrato bancário, planilha e memória.

**O que o sistema faz.** Centraliza alunas, contratos, ciclos de treino e pagamentos em um único lugar; calcula sozinho quando cada aluna entra na semana 7; avisa antes de vencer; controla recebimentos e inadimplência; e dá visão consolidada do negócio.

**O que o sistema deliberadamente NÃO faz.**

- Não monta nem entrega treino. Toda entrega acontece no MFIT, que permanece a ferramenta de execução. O sistema apenas **registra** o processo.
- Não substitui o MFIT em anamnese, avaliação física ou acesso da aluna.
- Não é acessado pela aluna. É ferramenta interna das duas pessoas.
- Não é acessado pela nutricionista do time. O envio da dieta é apenas registrado.
- Não emite nota fiscal nem integra com banco nesta versão. A baixa de pagamento é manual.
- Não tem fluxo formal de aprovação nesta versão.

## 2. Perfis de usuário e permissões

Dois perfis ativos. A separação não existe por desconfiança — existe para evitar erro de digitação em área que não é sua e para manter o financeiro fora da rotina operacional.

### Perfil A — Gestão Operacional (Amanda)

|  |  |
| --- | --- |
| **Quem é** | Responsável pela consultoria: vende, faz onboarding, monta e entrega treino no MFIT |
| **Vê** | Todas as alunas, status de onboarding, fila de trocas, fases em andamento, histórico completo da aluna, agenda de calls |
| **Faz** | Cadastra lead e registra call; cadastra aluna; controla checklist de onboarding; registra envio do treino inicial e de cada fase; registra avaliação postural; registra envio de dieta; registra interações |
| **NÃO faz** | Lançar ou dar baixa em pagamento; alterar valor de contrato; aplicar desconto; ver indicadores financeiros consolidados; configurar planos |

### Perfil B — Administrativo / Financeiro

|  |  |
| --- | --- |
| **Quem é** | Responsável pelo financeiro e pela administração do negócio |
| **Vê** | Tudo que o Perfil A vê, mais toda a camada financeira e os indicadores consolidados |
| **Faz** | Registra venda e condição de pagamento; gera e dá baixa em parcelas; registra inadimplência; calcula rescisão; registra renovação; configura planos, formas de pagamento e usuários |
| **NÃO faz** | Montar ou entregar treino — não é seu papel operacional |

### Perfil C — Consulta (previsto, não construído nesta versão)

Perfil de leitura restrita, para quando entrar uma assistente ou segunda treinadora. **A estrutura fica prevista no banco desde o início**; a tela não é construída agora. Prever custa quase nada; adaptar depois exige refazer o controle de acesso inteiro.

### Conflito identificado e como é tratado

Com duas pessoas, a mesma pessoa vende, precifica e confere o próprio recebimento. Não há como segregar de verdade. A proteção, portanto, **não vem da permissão — vem da rastreabilidade**: toda alteração de valor, desconto ou baixa de pagamento registra autor, data, valor anterior e valor novo (ver seção 11). É barato agora e impossível de reconstruir depois.

## 3. Módulos do sistema

Oito módulos, espelhando os cinco ciclos identificados na Fase 1.

| # | Módulo | O que contém |
| --- | --- | --- |
| 1 | **Cadastros base** | Planos, formas de pagamento, motivos de saída, usuários |
| 2 | **Comercial (funil)** | Leads, calls, desfecho, origem e motivo de não fechamento |
| 3 | **Alunas** | Cadastro e ficha consolidada da aluna |
| 4 | **Contratos** | Uma venda = um contrato. Valores, os dois relógios, renovação |
| 5 | **Onboarding** | Checklist de 4 itens e o prazo de 7 dias úteis |
| 6 | **Fases de treino** | O coração: ciclo de 8 semanas, semana 7, atrasos |
| 7 | **Financeiro** | Parcelas, baixas, taxas, inadimplência, rescisão |
| 8 | **Painel e indicadores** | Visão consolidada, construída por último |

### Ordem de construção recomendada

1. **Cadastros base** — sem plano cadastrado, nada mais funciona
2. **Alunas + Contratos** — a espinha dorsal
3. **Fases de treino** — a dor nº 1; justifica o sistema sozinho
4. **Financeiro** — a dor nº 2
5. **Onboarding** — importante, mas o negócio sobrevive algumas semanas sem ele
6. **Comercial (funil)** — valioso, mas não é o que está pegando fogo
7. **Painel e indicadores** — só depois de haver dado real

A ordem foge de propósito do padrão "começar pela venda". A venda é o início cronológico do processo, mas **o fluxo principal aqui é o ciclo de treino** — é ali que a operação dói.

### Migração dos dados existentes

As 31 alunas ativas precisam entrar no sistema com a **fase atual** e a **data do último treino entregue** corretas. Se essas datas nascerem erradas, o cálculo da semana 7 nasce errado e a equipe deixa de confiar no alerta — o que inutiliza a funcionalidade mais valiosa do sistema. Planejar a migração como etapa formal da Fase 5.

## 4. Regras de negócio — Cadastros base (RN-01 a RN-12)

**RN-01 — Plano como cadastro, não como código.** Todo plano é cadastrado pelo Perfil B, com: nome, duração em meses, valor padrão, intervalo de troca em semanas (padrão: 8), quantidade de avaliações posturais incluídas, se inclui dieta, se inclui call de entrega, e quantidade de fotos exigidas no onboarding. Planos novos entram sem alterar o sistema.

**RN-02 — Planos vigentes no início.** Quatro planos: Premium + Dieta 12 meses (R$ 4.800), Premium + Dieta 6 meses (R$ 2.700), Premium 12 meses (R$ 3.200 com bônus), Premium 6 meses (R$ 2.000 com bônus). Os valores são padrão e podem variar por negociação (RN-24).

**RN-03 — Avaliações posturais por plano.** Plano de 12 meses com avaliação postural: 2 avaliações. Plano de 6 meses: 1 avaliação. O sistema controla o saldo (RN-52).

**RN-04 — O número de fases não é cadastrado.** O sistema não fixa quantidade de fases no plano. Gera uma nova fase a cada 8 semanas enquanto a vigência estiver aberta, e calcula quantas faltam até o fim. Assim o sistema acompanha a realidade quando uma fase estica por atraso da aluna, em vez de brigar com ela.

**RN-05 — Plano em uso não pode ser alterado retroativamente.** Alterar o valor ou a duração de um plano afeta apenas contratos novos. Contratos existentes guardam suas próprias condições, congeladas no momento da venda.

**RN-06 — Plano não se exclui.** Plano que saiu de linha é **inativado**, não excluído. Deixa de aparecer para nova venda e permanece nos contratos antigos.

**RN-07 — Formas de pagamento cadastradas.** Pix à vista, Pix parcelado, cartão de crédito à vista, cartão de crédito parcelado, cartão recorrente, boleto, transferência, dinheiro. Cada forma tem um atributo obrigatório: **quitação na origem (sim/não)** — ver RN-60.

**RN-08 — Motivos de saída em lista fechada.** Motivo de saída nunca é texto livre, porque texto livre não vira indicador. Lista: Financeiro, Resultado, Saúde/lesão, Gravidez, Mudança de rotina, Abandono, Outro profissional, Fim natural, Outro. "Outro" exige justificativa em texto, obrigatória.

**RN-09 — Cancelamento e não renovação são saídas diferentes.** Cancelamento ocorre durante a vigência e gera rescisão (seção 10). Não renovação ocorre no fim do plano e não gera multa. O sistema registra as duas separadamente, porque o indicador de retenção depende de distingui-las.

**RN-10 — Motivos de não fechamento em lista fechada.** Preço, Timing, Foi para concorrente, Sem retorno, Não tinha perfil, Outro (com justificativa).

**RN-11 — Origem do lead em lista fechada.** Instagram, Indicação, Anúncio, Ex-aluna, Outro.

**RN-12 — Usuário não se exclui.** Usuário que sai é **inativado**, preservando a autoria de todos os registros históricos.

## 5. Regras de negócio — Comercial (RN-13 a RN-20)

Este módulo não existe hoje em lugar nenhum. É o que viabiliza o indicador de conversão.

**RN-13 — Lead com cadastro mínimo.** Nome e WhatsApp são obrigatórios; origem é obrigatória (RN-11). E-mail e país são opcionais nesta fase.

**RN-14 — Call é opcional no funil.** O sistema **não obriga** o lead a passar pela call. Lead que fecha direto por WhatsApp vai direto ao desfecho. Funil que obriga etapa é funil que a equipe deixa de usar.

**RN-15 — Estados do lead.** Novo · Call agendada · Call realizada · Fechou · Não fechou · Sem retorno.

**RN-16 — Motivo obrigatório no não fechamento.** Ao marcar um lead como "Não fechou", o motivo é obrigatório (RN-10). Não é possível salvar sem o motivo.

**RN-17 — Sem retorno é automático.** Lead sem interação registrada por 30 dias passa a "Sem retorno" automaticamente. Continua consultável e pode ser reativado.

**RN-18 — Fechamento gera contrato.** Ao marcar "Fechou", o sistema abre o cadastro da aluna e do contrato, aproveitando os dados já preenchidos do lead. Não há redigitação.

**RN-19 — Lead não se exclui.** Lead inválido é cancelado com justificativa obrigatória, mantendo o histórico.

**RN-20 — Ex-aluna que retorna é novo lead vinculado.** Quando a origem é "Ex-aluna", o sistema permite vincular ao cadastro anterior, preservando o histórico completo da pessoa.

## 6. Regras de negócio — Alunas e Contratos (RN-21 a RN-35)

**RN-21 — Cadastro da aluna.** Obrigatórios: nome, CPF, e-mail, país, WhatsApp. O CPF é único no sistema (RN-22).

**RN-22 — CPF único.** O sistema impede cadastrar duas alunas com o mesmo CPF. Ao detectar CPF existente, oferece vincular ao cadastro anterior (caso de retorno).

**RN-23 — Uma venda é um contrato.** Cada venda gera um contrato próprio, vinculado à aluna. Uma aluna pode ter vários contratos ao longo do tempo — histórico, atual e futuros.

### Os três valores (RN-24 a RN-26)

Esta é a distinção que hoje não existe na planilha e que faz o faturamento sair errado.

**RN-24 — Valor vendido.** O valor do contrato, que pode diferir do valor padrão do plano por negociação. Quando difere, **justificativa é obrigatória**. É este o valor usado como base para o cálculo de rescisão (RN-76).

**RN-25 — Valor pago pela aluna.** O total efetivamente desembolsado pela aluna, que pode ser maior que o valor vendido em função das taxas da condição de pagamento escolhida (cláusula 8.1 do contrato). Exemplo: valor vendido R$ 3.200, pago em 12× R$ 320 = R$ 3.840.

**RN-26 — Valor líquido recebido.** O que efetivamente entrou na conta, após taxas de operadora. É o valor que alimenta o indicador de margem por plano.

### Os dois relógios (RN-27 a RN-29)

O contrato tem duas datas de início, intencionalmente diferentes. Esta é a regra mais fácil de implementar errado.

**RN-27 — Relógio financeiro.** Conta a partir da **data do primeiro pagamento**. Governa: prazo de arrependimento de 7 dias (RN-73), tabela de consumo progressivo e cálculo de rescisão (RN-76), vencimento das parcelas.

**RN-28 — Relógio de vigência e treino.** Conta a partir da **data de entrega do treino inicial** (cláusula 7ª). Governa: vigência do plano, ciclo de fases de 8 semanas, alerta de renovação.

**RN-29 — As duas datas são armazenadas separadamente e nunca derivadas uma da outra.** Um contrato pode ter pagamento em janeiro e primeiro treino em fevereiro; os dois relógios correm em paralelo.

### Estados e ciclo de vida (RN-30 a RN-35)

**RN-30 — Estados do contrato.** Em onboarding · Ativo · Pausado · Suspenso por inadimplência · Encerrado (fim natural) · Cancelado (rescisão) · Abandonado.

**RN-31 — Contrato só fica Ativo após a entrega do treino inicial.** Antes disso permanece "Em onboarding", mesmo que já pago.

**RN-32 — Alerta de renovação na última fase.** O sistema sinaliza a renovação no **início da última fase** da vigência — que é quando o contato de renovação acontece na prática.

**RN-33 — Renovação gera novo contrato vinculado.** A renovação nunca edita o contrato antigo. Cria um contrato novo, referenciando o anterior. O antigo é encerrado como "Fim natural". Essa regra é o que torna possível medir taxa de renovação.

**RN-34 — Encerramento exige motivo.** Todo contrato encerrado, por qualquer via, registra motivo da lista fechada (RN-08) e data.

**RN-35 — Contrato não se exclui.** Contrato lançado errado é cancelado com justificativa obrigatória, preservando o histórico completo.

## 7. Regras de negócio — Onboarding (RN-36 a RN-44)

Este módulo existe para responder a uma pergunta que hoje ninguém consegue responder: **onde o onboarding trava?**

**RN-36 — Checklist de quatro itens.** Todo contrato novo abre um checklist com quatro itens, cada um com data de conclusão própria:

1. Cadastro realizado no MFIT
2. Anamnese e avaliação física preenchidas no MFIT
3. Fotos enviadas (3 fotos ou análise postural completa, conforme o plano — RN-01)
4. Contrato assinado

**RN-37 — O prazo de 7 dias úteis só começa com os quatro itens concluídos.** Enquanto faltar qualquer item, o contador fica parado. Isso reproduz a cláusula 4ª, §4º do contrato: o fornecimento incompleto de informações suspende a contagem do prazo.

**RN-38 — O sistema mostra o item que está travando.** Para cada onboarding em aberto, exibe qual item falta e há quantos dias. É este dado que alimenta o indicador de tempo médio de onboarding.

**RN-39 — Quantidade de fotos conforme o plano.** Planos com avaliação postural exigem o conjunto completo; os demais, 3 fotos. Definido no cadastro do plano.

**RN-40 — Entrega do treino inicial encerra o onboarding.** Ao registrar a entrega, o sistema: encerra o checklist, muda o contrato para Ativo (RN-31), grava a data como início da vigência (RN-28) e **abre automaticamente a Fase 1** (RN-45).

**RN-41 — Call de entrega conforme o plano.** Quando o plano inclui call de entrega do primeiro treino, o sistema registra a data da call junto à entrega.

**RN-42 — Onboarding parado vira pendência ativa.** Onboarding sem conclusão após 15 dias do fechamento aparece como pendência na tela inicial do Perfil A.

**RN-43 — Prazo em dias úteis.** Os 7 dias são úteis (cláusula 4ª, §4º), não corridos. O sistema calcula desconsiderando sábados, domingos e feriados nacionais.

**RN-44 — Entrega fora do prazo é registrada, não impedida.** Se a entrega do treino inicial ultrapassar os 7 dias úteis, o sistema registra o atraso para fins de indicador, mas não bloqueia a operação.

## 8. Regras de negócio — Fases de treino (RN-45 a RN-58)

Este é o coração do sistema. **A inversão fundamental: o relógio deixa de ser da aluna e passa a ser do sistema.** A aluna continua com a obrigação contratual de avisar, mas a empresa deixa de depender disso para saber que a troca chegou.

### Estrutura da fase (RN-45 a RN-49)

**RN-45 — Fase 1 nasce com a entrega do treino inicial.** A data da entrega é o dia zero da Fase 1 (RN-28, RN-40).

**RN-46 — Cada fase dura 8 semanas.** O intervalo vem do cadastro do plano (RN-01), com padrão de 8 semanas para todos os planos vigentes.

**RN-47 — Dados de cada fase.** Número da fase, data de início, data prevista de fim (início + 8 semanas), data de início da semana 7 (início + 42 dias), status, itens recebidos da aluna, itens entregues pela consultoria, e observações.

**RN-48 — Estados da fase.** Em andamento · Semana 7 (aguardando aluna) · Material recebido · Em montagem · Entregue · **Atrasada**.

**RN-49 — Nova fase nasce da entrega da anterior.** Ao registrar a entrega da fase N, o sistema fecha a fase N e abre a fase N+1 com dia zero na data da entrega. É a mesma lógica da Fase 1: **o relógio conta da entrega, nunca da data prevista.**

### O alerta (RN-50 a RN-51)

**RN-50 — Semana 7 é calculada, não informada.** No 42º dia após o início da fase, o sistema muda o status para "Semana 7" e a aluna passa a aparecer na fila de trocas do Perfil A. Isso acontece **independentemente de a aluna avisar**.

**RN-51 — Fase vira Atrasada na semana 8.** Passados 56 dias do início sem a entrega da nova fase, o status vira "Atrasada" e o sistema passa a contar os dias de atraso. A fase atrasada sobe ao topo da fila, ordenada por dias de atraso. Este é o alerta que hoje não existe e que gera treino vencido e acesso fechado no MFIT.

### Entregáveis da fase (RN-52 a RN-55)

**RN-52 — Avaliação postural com saldo controlado.** O sistema controla quantas avaliações o plano inclui (RN-03), quantas já foram realizadas e em que fase. Impede registrar avaliação além do saldo, salvo com justificativa obrigatória (caso de cortesia negociada).

**RN-53 — Registro de fotos e anamnese da troca.** Cada fase registra se a aluna enviou fotos atualizadas e respondeu a anamnese, com as respectivas datas. Sem esses itens, a fase não avança para "Material recebido".

**RN-54 — Call de troca conforme o plano.** Planos com call registram a data da videochamada de entrega da fase.

**RN-55 — Registro de envio da dieta.** Em planos com nutricionista, o sistema registra apenas que a dieta foi enviada e quando. A nutricionista não acessa o sistema.

### Ajustes e exceções (RN-56 a RN-58)

**RN-56 — Ajuste no meio do ciclo não reinicia a contagem.** Ajustes de treino são normais e esperados. São registrados na fase corrente, com data e descrição, e **não alteram a data prevista da próxima troca**.

**RN-57 — Fase não se exclui.** Fase lançada errada é cancelada com justificativa obrigatória. O sistema recalcula as datas subsequentes.

**RN-58 — Correção de data retroativa exige justificativa.** Alterar a data de entrega de uma fase já registrada (caso típico da migração inicial) exige justificativa, porque recalcula todo o ciclo seguinte.

## 9. Regras de negócio — Financeiro (RN-59 a RN-72)

### Comportamento por forma de pagamento (RN-59 a RN-63)

Esta é a regra que mais gera erro se mal implementada: **"parcelado" tem dois comportamentos financeiros opostos.**

**RN-59 — Toda forma de pagamento tem um atributo de quitação na origem.** Definido no cadastro (RN-07).

**RN-60 — Quitação na origem: cartão e à vista.** Cartão de crédito (à vista ou parcelado), Pix à vista, dinheiro e transferência geram **uma única entrada, já quitada**. No cartão parcelado, a operadora repassa o valor integral à contratada (cláusula 12ª) — o parcelamento existe apenas para a aluna. Não há recebível mensal a controlar.

**RN-61 — Recebível mensal: Pix parcelado e boleto.** Geram **uma parcela por mês**, cada uma com vencimento, valor, status e baixa próprios. É aqui que mora o controle de inadimplência real.

**RN-62 — Cartão recorrente.** Gera parcela mensal com baixa esperada automática; falha de cobrança é registrada como parcela em aberto.

**RN-63 — Taxa registrada por transação.** Cada entrada registra o valor bruto e o valor líquido recebido (RN-26). Sem esse registro, o indicador de margem por plano não existe.

### Baixa e conferência (RN-64 a RN-66)

**RN-64 — Baixa é manual nesta versão.** Não há integração bancária. O Perfil B registra a baixa informando data, valor e forma.

**RN-65 — Baixa registra autoria.** Toda baixa grava quem lançou e quando (RN-88).

**RN-66 — Baixa parcial é permitida.** Parcela pode receber pagamento parcial, ficando com saldo em aberto.

### Inadimplência (RN-67 a RN-70)

Os marcos vêm direto do contrato (cláusulas 8.3, 8.4, 13.3, 13.4).

| Dias de atraso | Situação | Ação do sistema |
| --- | --- | --- |
| 1 a 10 | Em atraso | Sinaliza para cobrança |
| Acima de 10 | Passível de suspensão | Alerta: autoriza suspender acesso e serviços |
| Acima de 45 | Passível de cobrança judicial | Alerta de escalonamento |

**RN-67 — Cálculo de encargos.** Sobre parcela em atraso: multa de 2% sobre o valor da parcela, mais juros de 1% ao mês pro rata die (cláusula 8.3). O sistema **calcula e sugere**; a cobrança efetiva do encargo é decisão registrada do Perfil B.

**RN-68 — Suspensão não é automática.** Passados 10 dias, o sistema alerta, mas a suspensão é ação manual com registro de data e justificativa. Suspensão automática em negócio de relacionamento causa dano maior que o inadimplemento.

**RN-69 — Suspensão não pausa nem prorroga nada.** Conforme a cláusula 8.5: o período suspenso não gera prorrogação da vigência, reposição de atendimentos nem restituição. As parcelas vencidas e vincendas continuam exigíveis.

**RN-70 — Suspensão não é cancelamento.** São estados distintos. Suspensão é reversível com a regularização do débito.

### Outras (RN-71 a RN-72)

**RN-71 — Estorno de cartão gera cobrança, não baixa negativa.** Quando a operadora estorna, o sistema registra o estorno e gera o valor como devido pela aluna, acrescido da multa cabível (cláusula 12.2).

**RN-72 — Lançamento financeiro não se exclui.** Lançamento errado é estornado com justificativa obrigatória, mantendo os dois registros visíveis no histórico.

## 10. Regras de negócio — Pausa, cancelamento e rescisão (RN-73 a RN-85)

### Arrependimento (RN-73)

**RN-73 — Sete dias com reembolso integral.** Cancelamento solicitado em até 7 dias corridos da **data do primeiro pagamento** (RN-27) gera reembolso de 100%, sem multa ou desconto, processado em até 10 dias úteis (cláusula 9ª, art. 49 do CDC). Nesse caso a tabela de consumo não se aplica.

### Tabelas de consumo progressivo (RN-74 a RN-75)

**RN-74 — Tabela do plano de 12 meses.**

| Mês | Consumo | Mês | Consumo |
| --- | --- | --- | --- |
| 1 | 40% | 7 | 75% |
| 2 | 50% | 8 | 80% |
| 3 | 55% | 9 | 85% |
| 4 | 60% | 10 | 90% |
| 5 | 65% | 11 | 95% |
| 6 | 70% | 12 | 100% |

**RN-75 — Tabela do plano de 6 meses.**

| Mês | Consumo |
| --- | --- |
| 1 | 40% |
| 2 | 55% |
| 3 | 70% |
| 4 | 80% |
| 5 | 90% |
| 6 | 100% |

As duas tabelas partem de 40% no primeiro mês, refletindo o custo concentrado de entrada: anamnese, avaliação física, análise das fotos e montagem do treino inicial.

### Cálculo (RN-76 a RN-80)

**RN-76 — Base de cálculo é o valor vendido.** O cálculo usa o **valor vendido** (RN-24), não o valor pago pela aluna com taxas. Fundamento: cláusula 8.1 — o valor contratado é valor líquido, sem considerar taxas da condição de pagamento.

**RN-77 — Contagem de meses.** Conta da data do primeiro pagamento, em períodos de 30 dias corridos. **Mês parcial arredonda para o mês completo seguinte** (cláusula 10.4). Exemplo: 45 dias corridos = 2º mês.

**RN-78 — Fórmula.**

```
Consumo acumulado  = Valor vendido × % da tabela
Saldo remanescente = Valor vendido − Consumo acumulado
Multa rescisória   = 20% × Saldo remanescente
```

**RN-79 — Exemplos de conferência.** O sistema deve reproduzir estes resultados:

| Plano | Valor | Cancela no | Consumo | Saldo | Multa |
| --- | --- | --- | --- | --- | --- |
| Premium 12m | R$ 3.200 | 3º mês (55%) | R$ 1.760 | R$ 1.440 | R$ 288 |
| Premium 12m | R$ 3.200 | 8º mês (80%) | R$ 2.560 | R$ 640 | R$ 128 |
| Premium + Dieta 12m | R$ 4.800 | 5º mês (65%) | R$ 3.120 | R$ 1.680 | R$ 336 |
| Premium 6m | R$ 2.000 | 2º mês (55%) | R$ 1.100 | R$ 900 | R$ 180 |
| Qualquer | — | último mês (100%) | total | R$ 0 | R$ 0 |

**RN-80 — Parcelas vencidas continuam devidas.** A multa não substitui as parcelas já vencidas, que permanecem exigíveis (cláusula 10.6).

### Devolução (RN-81 a RN-82)

**RN-81 — Pagamento quitado na origem gera devolução.** Quando o contrato foi quitado na origem (RN-60) e a aluna cancela, o sistema apura o valor a devolver:

```
Valor a devolver = Saldo remanescente − Multa rescisória
```

Exemplo: Premium 12m de R$ 3.200 cancelado no 3º mês → devolver R$ 1.440 − R$ 288 = **R$ 1.152**.

**RN-82 — Devolução é lançamento financeiro próprio.** Gera uma obrigação a pagar, com data, valor e comprovante, rastreável como qualquer outro lançamento.

### Pausa (RN-83 a RN-84)

**RN-83 — Pausa só por necessidade médica.** Exige data de início, previsão de retorno, motivo e registro de quem autorizou.

**RN-84 — A pausa congela os três relógios, com uma exceção.** Congela o ciclo de treino, a vigência e o financeiro. **Exceção:** contratos quitados na origem (à vista ou cartão) não têm pagamento a pausar — nesses casos apenas treino e vigência congelam. Ao retornar, o sistema recalcula todas as datas futuras somando o período pausado.

### Abandono (RN-85)

**RN-85 — Abandono é estado, não cancelamento.** Conforme a cláusula 13ª, abandono é a ausência de interação por mais de 30 dias corridos. O contrato permanece válido e as obrigações financeiras continuam integralmente exigíveis (cláusula 13.1). O sistema registra o estado; **não há detecção automática nesta versão** — é marcação manual.

## 11. Regras de negócio — Rastreabilidade e gerais (RN-86 a RN-95)

Com duas pessoas e sem fluxo de aprovação, **a rastreabilidade é a única proteção estrutural do sistema**. Dado que não foi registrado no momento da ação não pode ser reconstruído depois — é a única decisão deste documento que não tem volta.

**RN-86 — Nada se exclui.** Nenhum registro do sistema pode ser excluído. Registros inválidos são cancelados com justificativa obrigatória, mantendo o histórico completo e visível.

**RN-87 — Justificativa obrigatória nos pontos sensíveis.** Exigem justificativa em texto, obrigatória:

| Situação | O que fica registrado |
| --- | --- |
| Valor diferente do padrão do plano | Valor padrão, valor praticado, justificativa, autor |
| Pausa médica | Motivo, período, quem autorizou |
| Cancelamento e rescisão | Cálculo aplicado, valor final, justificativa de qualquer diferença |
| Baixa ou estorno de pagamento | Data, valor, forma, autor |
| Cancelamento de qualquer registro | Justificativa obrigatória |
| Saída da aluna | Motivo da lista fechada (RN-08) |
| Avaliação postural além do saldo | Justificativa |
| Alteração retroativa de data de fase | Justificativa (RN-58) |

**RN-88 — Toda alteração grava autor, data/hora, valor anterior e valor novo.** Sem exceção, em todos os módulos.

**RN-89 — Histórico em botão único.** Cada registro tem um único botão de histórico, reunindo todas as alterações. Nunca dois botões de histórico na mesma tela.

**RN-90 — Registro de acesso.** O sistema registra login de cada usuário, com data e hora.

**RN-91 — Alteração de permissão é rastreada.** Mudanças de perfil ou de permissão individual ficam registradas com autor e data.

**RN-92 — Sem fluxo formal de aprovação nesta versão.** Decisão consciente: com duas pessoas que conversam o dia inteiro, botão de "aprovar" vira clique automático e perde o sentido. A proteção é o registro com justificativa (RN-87). Quando entrar uma terceira pessoa, a estrutura já suporta aprovação sem refazer nada.

**RN-93 — Datas nunca são derivadas por conveniência.** O sistema nunca supõe uma data a partir de outra. Se um dado não foi informado, fica em branco e aparece como pendência.

**RN-94 — Toda tela respeita o perfil.** Um usuário nunca vê ação que não pode executar — o botão não aparece, em vez de aparecer e recusar.

**RN-95 — Dados pessoais das alunas.** CPF, e-mail, WhatsApp e fotos são dados pessoais sob a LGPD. O acesso é restrito aos dois perfis, o registro de acesso é obrigatório (RN-90), e o sistema não expõe esses dados em telas de listagem geral além do necessário.

## 12. Fluxos de processo

### Fluxo 1 — Comercial (funil)

| Etapa | Quem | O que acontece no sistema |
| --- | --- | --- |
| Lead entra | Amanda | Cadastra nome, WhatsApp e origem |
| Call agendada | Amanda | Registra data/hora prevista |
| Call realizada | Amanda | Marca como realizada |
| Desfecho | Amanda | **Fechou** → gera contrato · **Não fechou** → motivo obrigatório · **Sem retorno** → automático após 30 dias |

*Alternativo:* lead que fecha direto por WhatsApp pula a call e vai ao desfecho (RN-14).

### Fluxo 2 — Onboarding

```
Fechamento → contrato criado → checklist de 4 itens
      ↓
  os 4 concluídos → dispara prazo de 7 dias úteis
      ↓
  entrega do treino inicial (+ call, se o plano tiver)
      ↓
  contrato vira Ativo · dia zero da Fase 1
```

*Alternativo:* item pendente mantém o contador parado e o sistema mostra o que falta e há quantos dias (RN-37, RN-38). Onboarding parado há mais de 15 dias vira pendência ativa.

### Fluxo 3 — Ciclo de fase (fluxo principal)

```
Entrega da fase N → dia 0
      ↓
  semanas 1 a 6: Em andamento
      ↓
  dia 42 → status Semana 7 → ALERTA na fila de trocas
      ↓
  aluna envia fotos + anamnese → Material recebido
      ↓
  Amanda monta → Em montagem
      ↓
  entrega (+ call, se o plano tiver) → dia 0 da fase N+1
```

*Alternativos:*

- **Aluna não envia até o dia 56** → status Atrasada, com contagem de dias, no topo da fila (RN-51)
- **Ajuste no meio do ciclo** → registrado na fase corrente, sem reiniciar a contagem (RN-56)
- **Avaliação postural** → registrada na fase em que acontece, descontando do saldo (RN-52)
- **Dieta** → registro de envio, sem acesso da nutricionista (RN-55)

### Fluxo 4 — Financeiro

```
Contrato criado → forma de pagamento define o comportamento
      ↓
  quitação na origem → uma entrada única quitada
  recebível mensal   → uma parcela por mês, com baixa individual
      ↓
  atraso: 1-10 dias → cobrança
          +10 dias  → alerta de suspensão
          +45 dias  → alerta de escalonamento
```

### Fluxo 5 — Renovação ou saída

```
Início da última fase → alerta de renovação → contato
      ↓
  renova    → novo contrato vinculado ao anterior; o antigo encerra como Fim natural
  não renova → encerra com motivo da lista fechada
```

### Fluxo 6 — Pausa médica

Registro de motivo, data de início e previsão de retorno → congela treino, vigência e financeiro (exceto quitados na origem) → no retorno, recalcula todas as datas futuras somando o período pausado.

### Fluxo 7 — Cancelamento e rescisão

```
Solicitação de cancelamento
      ↓
  até 7 dias do 1º pagamento → reembolso integral, sem multa
      ↓
  após 7 dias → meses corridos desde o 1º pagamento
              → % da tabela (12m ou 6m)
              → saldo remanescente
              → multa de 20% sobre o saldo
      ↓
  quitado na origem → apura valor a devolver (saldo − multa)
  recebível mensal  → apura multa a receber + parcelas vencidas
```

## 13. Indicadores

Construídos por último (módulo 8), porque painel sem dado mostra zero em tudo e não pode ser validado.

### Painel operacional — Perfil A

| Indicador | Pergunta que responde | Origem |
| --- | --- | --- |
| Alunas na semana 7 | Quem preciso atender esta semana? | Fases, dia 42 |
| Fases atrasadas | O que já passou do prazo e há quanto tempo? | Fases, dia 56+ |
| Onboardings em aberto | Quem ainda não começou e o que falta? | Checklist |
| Entregas previstas (7 dias) | O que vem pela frente? | Fases |

### Painel financeiro — Perfil B

| Indicador | Pergunta que responde | Origem |
| --- | --- | --- |
| Faturamento do mês | Vendido × recebido × líquido | Contratos + lançamentos |
| Receita já contratada (6 meses) | Quanto está garantido sem nova venda? | Parcelas a vencer |
| Valor em atraso hoje | Quanto está parado, por aluna e faixa de dias | Parcelas vencidas |
| Ticket médio por plano | Qual plano sustenta o faturamento? | Contratos |
| Margem por plano após taxas | Qual forma de pagamento vale incentivar? | Valor líquido (RN-63) |

### Painel de negócio — ambos

| Indicador | Pergunta que responde | Observação |
| --- | --- | --- |
| **Taxa de renovação por plano** | O negócio retém? | O indicador mais importante de um negócio de recorrência. Depende de RN-33 |
| Taxa de conversão da call | Quantos leads viram alunas? | Nasce vazio: depende do funil, que hoje não existe |
| Conversão por origem | Qual canal traz aluna que fecha? | Depende de RN-11 |
| Tempo médio de onboarding | Quanto demora do fechamento ao 1º treino? E onde trava? | Depende de RN-38 |
| Alunas ativas, novas e perdidas no mês | Como está o saldo do mês? |  |
| Motivos de saída agrupados | Por que as alunas saem? | Nasce vazio: depende de RN-08 |

**Nota sobre indicadores que nascem vazios.** Conversão e motivos de saída dependem de dado que hoje não é coletado. Começam sem histórico e ganham valor ao longo dos meses. Isso é esperado e não indica erro.

## 14. Padrões de tela

Definidos antes da primeira tela e repetidos em todas. Sistema com telas que parecem feitas por pessoas diferentes passa sensação de improviso, mesmo funcionando bem.

### Significado das cores

A cor carrega significado fixo em todo o sistema, nunca decorativo:

| Cor | Significado | Onde aparece |
| --- | --- | --- |
| Neutro | Em andamento, normal | Fase em andamento, parcela a vencer |
| Atenção | Requer ação em breve | Semana 7, parcela vencendo, renovação próxima |
| Crítico | Requer ação agora | Fase atrasada, parcela vencida, onboarding travado |
| Positivo | Concluído | Fase entregue, parcela paga, contrato ativo |
| Inativo | Encerrado, cancelado, pausado | Contratos fora de operação |

### Estrutura padrão

- **Cabeçalho:** nome da tela, filtros à direita, ação principal como botão destacado
- **Ações:** a ação mais frequente sempre no caminho mais curto; ações destrutivas separadas e com confirmação
- **Tabelas:** filtro no topo, ordenação por coluna, contagem de registros visível
- **Histórico:** botão único por registro (RN-89)
- **Estado vazio:** toda listagem tem texto explicando o vazio e o que fazer — nunca tela em branco
- **Confirmação:** cancelamento pede justificativa na mesma janela da confirmação
- **Responsividade:** o sistema será acessado em computador, tablet e celular. A fila de trocas e a consulta de aluna precisam funcionar bem no celular, porque é onde a operação acontece no dia a dia

### Tela inicial

Cada perfil abre em um painel diferente, com as pendências que lhe cabem: o Perfil A abre na fila de trocas; o Perfil B, no resumo financeiro.

## 15. Decisões pendentes e itens adiados

### Pendências a resolver antes da Fase 5

**P-01 — Validar as tabelas de consumo com quem redigiu o contrato.** O contrato-modelo atual traz vigência de 4 meses e tabela de 40/60/80/100%, incompatível com os planos de 6 e 12 meses efetivamente vendidos. As tabelas de RN-74 e RN-75 precisam ser refletidas no instrumento contratual, sob pena de o sistema calcular por uma regra e o contrato assinado dizer outra.

**P-02 — Revisar o risco da devolução em contratos de cartão.** A decisão registrada (RN-81) é devolver o saldo remanescente descontada a multa. Vale confirmar com apoio jurídico. Em relação de consumo, cláusula que retém valor de serviço não prestado costuma ser questionada, e contestação de cartão é problema da contratada, não da aluna. Este documento registra a decisão comercial; não substitui parecer jurídico.

**P-03 — Atualizar o contrato-modelo.** O modelo atual menciona vigência de 4 meses e valor de R$ 1.200, que não correspondem a nenhum plano vigente. Precisa ser alinhado aos quatro planos de RN-02.

**P-04 — Definir feriados considerados.** RN-43 usa dias úteis. Definir se considera apenas feriados nacionais ou também estaduais/municipais de Aracruz-ES.

### Itens deliberadamente adiados

Registrados para que o "depois" não se perca:

- **Detecção automática de abandono** (RN-85) — hoje é marcação manual
- **Integração bancária para baixa automática** (RN-64) — hoje é manual
- **Perfil C de consulta** — estrutura prevista no banco, tela não construída
- **Emissão de nota fiscal** — fora do escopo desta versão
- **Aplicação automática de encargos de mora** (RN-67) — o sistema calcula e sugere; a cobrança é decisão registrada
- **Portal da aluna** — o MFIT permanece como canal único com a aluna

### Próximos passos da metodologia

| Fase | Situação |
| --- | --- |
| 1 — Descoberta | Concluída |
| 2 — Modelagem | Concluída |
| 3 — Regras de negócio | **Este documento** — validar antes de avançar |
| 4 — Prototipagem | Próxima: desenhar tela a tela, começando pela fila de trocas |
| 5 — Construção | Uma tela por vez, na ordem da seção 3 |
| 6 — Consolidação | Rastreabilidade, acesso, ambiente próprio, licenças |

## 16. Ambiente e escala

### Hospedagem definida

**Hostinger VPS, plano KVM 2, datacenter de São Paulo.** A hospedagem compartilhada foi descartada: Next.js exige um processo Node em execução contínua e um build que consome memória, o que a compartilhada não sustenta com segurança.

| Recurso | KVM 2 |
|---|---|
| vCPUs | 2 |
| RAM | 8 GB |
| Armazenamento | 100 GB NVMe |
| Acesso | Root completo, SSH |
| Backups | Semanais da Hostinger, mais rotina própria |

O KVM 1, com 4 GB, foi descartado porque `next build` é a operação mais pesada do ciclo e pode ser interrompida por falta de memória — justamente quando o sistema já está em produção e você precisa publicar uma correção.

**Tudo no mesmo servidor:** Nginx como proxy reverso, Certbot para HTTPS, Node 22 LTS com PM2 mantendo a aplicação de pé, e MySQL 8 local, sem exposição para a internet. O banco conversa com a aplicação por `localhost`, o que elimina latência de rede e remove a superfície de ataque.

**Deploy:** repositório no GitHub, e no servidor `git pull && pnpm install && pnpm build && pm2 reload`.

**Backup:** além do backup do VPS, um `mysqldump` diário por cron, copiado para fora do servidor. O backup da Hostinger protege contra falha de infraestrutura; o seu protege contra erro humano, que é o que costuma acontecer.

### Fotos fora do sistema

As fotos de avaliação ficam no computador do administrador e **não entram no sistema**. O sistema registra apenas se as fotos chegaram e quando (RN-53, RN-36). Isso elimina o armazenamento de imagem corporal em servidor e a exposição de LGPD correspondente.

**Risco que permanece fora do sistema:** as fotos no computador são o único registro da evolução das alunas. Se o disco falhar, o histórico de todas se perde. Backup em nuvem é recomendável, ainda que o sistema não as toque.

### Escala projetada

Meta de 100 alunas, com horizonte de 200 a 300.

**Volume de dados:** 300 alunas geram cerca de 1.800 registros de fase e 3.600 registros financeiros. Somando renovações ao longo de cinco anos, algo em torno de 30 mil linhas. MySQL suporta isso sem dificuldade. **A stack não precisa mudar.**

**O gargalo real é operacional, não técnico.** Com trocas a cada 8 semanas:

| Alunas ativas | Trocas por semana | Trocas por dia útil |
|---|---|---|
| 31 | ~4 | menos de 1 |
| 100 | ~12,5 | ~2,5 |
| 200 | ~25 | 5 |
| 300 | ~37,5 | ~7,5 |

O sistema não resolve esse teto, mas é ele que torna o número visível antes de o limite ser atingido. Vale acompanhar "trocas por semana" como indicador de capacidade.

### Consequências de desenho (RN-96 e RN-97)

**RN-96 — Toda listagem nasce paginada e filtrável.** Uma tela que carrega tudo de uma vez funciona com 31 alunas e trava com 300. Vale para o mapa de trocas, a lista de alunas, o financeiro e qualquer listagem futura.

**RN-97 — Índices no banco desde a primeira migration.** Nas colunas consultadas com frequência: data de início da fase, status da fase, contrato, aluna, vencimento de parcela. Criar depois exige intervenção em base já populada.

### Perfis: decisão mantida

A Amanda permanece a única treinadora, inclusive no horizonte de 300 alunas. Apoios futuros seriam auxiliares, não substitutos. **Não há campo de treinadora responsável na aluna**, e nenhuma tela filtra por carteira. O Perfil C (seção 2) segue previsto no banco e tratado como permissão, não como divisão de atendimento.

## 17. Arquitetura técnica

Decisões tomadas antes da primeira linha de código, para que todo prompt de implementação as cite.

### Stack

| Camada | Escolha |
|---|---|
| Framework | Next.js 15, App Router |
| Linguagem | TypeScript, modo estrito |
| Banco | MySQL 8 |
| ORM | Prisma, com migrations versionadas |
| Autenticação | Auth.js (NextAuth), provedor Credentials |
| Estilo | Tailwind CSS |
| Componentes | shadcn/ui |
| Tabelas | TanStack Table |
| Formulários | React Hook Form com validação Zod |
| Gráficos | Recharts |
| Datas | date-fns, locale pt-BR |
| Valores monetários | Prisma Decimal, com decimal.js na aplicação |
| Testes | Vitest, apenas para as regras de cálculo |
| Gerenciador de pacotes | pnpm |

**TypeScript não é opcional aqui.** O domínio tem três valores monetários parecidos (RN-24 a RN-26) e duas datas de início que não podem se confundir (RN-27 a RN-29). O tipo impede trocar um pelo outro.

**Valores monetários nunca usam `number`.** Em JavaScript, `0.1 + 0.2` não resulta em `0.3`. No cálculo de rescisão isso vira centavo errado em documento assinado pela aluna. Use `Decimal` no Prisma e decimal.js na aplicação, ou trabalhe em centavos inteiros.

### Deliberadamente fora

Redux, Zustand ou qualquer gerenciador de estado global; tRPC e GraphQL, já que Server Actions cobrem o caso; Docker, que não ajuda com uma pessoa mantendo um servidor só; monorepo e microsserviços.

### Convenções obrigatórias

- **Tabelas e colunas em português, minúsculas, com underscore** — o vocabulário do sistema é o do negócio (`alunas`, `contratos`, `fases_treino`, `parcelas`)
- **Toda tabela carrega** `criado_em`, `criado_por`, `alterado_em`, `alterado_por`
- **Nenhuma exclusão física** — colunas `cancelado_em`, `cancelado_por`, `cancelamento_justificativa` (RN-86)
- **Valores monetários em `Decimal(10,2)`**, datas em `DateTime`, nunca texto
- **Toda listagem paginada** (RN-96), com índice na coluna filtrada (RN-97)
- **Chaves estrangeiras declaradas**, inclusive nas colunas de autoria
- **Fuso `America/Sao_Paulo`**, formato de data `dd/MM/yyyy`, moeda `R$ 1.234,56`

### A camada de auditoria

As RN-86 a RN-88 exigem que toda alteração registre autor, data, valor anterior e valor novo. **Isso é uma camada central, nunca código repetido em cada tela.**

A implementação correta é uma *Prisma Client extension* que intercepta `update` e `delete` e grava na tabela `auditoria` sozinha. Escreve-se uma vez e vale para o sistema inteiro. Implementar tela a tela garante que uma hora alguém esquece — e dado não registrado no momento da ação não se reconstrói.

### Segurança mínima

- Senhas com hash via Auth.js, nunca em texto
- Verificação de permissão no Server Action e no middleware, nunca só na interface (RN-94)
- Registro de login e de tentativa falha (RN-90)
- Variáveis sensíveis em `.env`, fora do repositório

### Estrutura de pastas

```
/app                  rotas do App Router, uma pasta por módulo
/components           componentes compartilhados e shadcn/ui
/lib
  /db                 cliente Prisma e a extension de auditoria
  /auth               configuração do Auth.js
  /regras             cálculos de negócio, testáveis isoladamente
/prisma
  schema.prisma
  /migrations         versionadas, aplicadas em ordem
```

O diretório `/lib/regras` concentra semana 7, dias úteis, tabelas de consumo e rescisão. São funções puras, sem banco e sem interface — e são as únicas que recebem teste automatizado.

## 18. Previsão original e prevista recalculada

O sistema guarda **duas previsões** para cada troca, e a diferença entre elas é o indicador de pontualidade da aluna.

**Previsão original.** Calculada uma única vez, no momento da entrega do primeiro treino, para todas as fases do plano. **Nunca muda.** Serve ao contrato: a vigência de 12 meses não estica porque a aluna atrasou o envio do material.

**Prevista recalculada.** A cada entrega real, a próxima troca é recalculada a partir da data efetiva (RN-49). Serve à operação: a aluna sempre tem 8 semanas de treino entre uma fase e outra.

As duas aparecem lado a lado no mapa de trocas e no modal de registro de troca. Quando a distância entre elas cresce, o sistema está sinalizando que a aluna chegará ao fim da vigência sem completar todas as fases — caso que vale tratar antes, não depois.
