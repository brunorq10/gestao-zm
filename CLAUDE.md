# Sistema de Gestão — Consultoria Online Método ZM

Sistema interno de gestão de uma consultoria online de personal training.
Usado por duas pessoas: Amanda (gestão operacional) e o administrador
(financeiro e administrativo). Hoje o processo vive em três planilhas.

O documento de requisitos completo está em `docs/BRD.md`, com 97 regras
numeradas (RN-01 a RN-97). **Toda decisão de implementação cita a RN
correspondente.** Quando houver dúvida, consulte o BRD antes de decidir —
e se o BRD não responder, pergunte em vez de supor.

---

## As duas dores que o sistema resolve

1. **O relógio da troca de treino é da aluna, não da empresa.** A aluna
   deve avisar quando chega na semana 7. Quando não avisa, o treino vence
   e o MFIT fecha o acesso. O sistema inverte isso: calcula sozinho.
2. **O financeiro não tem fonte única.** Está dividido entre extrato
   bancário, planilha e memória.

## O que o sistema NÃO faz

- Não monta nem entrega treino. Isso acontece no MFIT, que continua sendo
  a ferramenta de execução. O sistema apenas **registra** o processo.
- Não é acessado pelas alunas nem pela nutricionista.
- Não armazena fotos. Registra apenas se chegaram e quando.
- Não emite nota fiscal, não integra com banco. Baixa de pagamento é manual.
- Não tem fluxo formal de aprovação (RN-92).

---

## Stack

| Camada | Escolha |
|---|---|
| Framework | Next.js 15, App Router |
| Linguagem | TypeScript, modo estrito |
| Banco | PostgreSQL (decisão de 25/09/2026; o BRD ainda cita MySQL 8) |
| ORM | Prisma 7, migrations versionadas, adapter `@prisma/adapter-pg` |
| Auth | Auth.js (NextAuth), provedor Credentials |
| Estilo | Tailwind CSS |
| Componentes | shadcn/ui |
| Tabelas | TanStack Table |
| Formulários | React Hook Form + Zod |
| Gráficos | Recharts |
| Datas | date-fns, locale pt-BR |
| Testes | Vitest, só para as regras de cálculo |
| Pacotes | pnpm |

**Fora de escopo:** Redux, Zustand, tRPC, GraphQL, Docker, monorepo.
Server Actions cobrem o que tRPC cobriria. Estado global não é necessário.

**Produção (decisão de 11/12/2026, substitui a VPS Hostinger):** Vercel,
região São Paulo (`gru1`, em `vercel.json`), com banco **Supabase**
(PostgreSQL, região São Paulo, só o banco: Data API desligada). Repositório privado no GitHub; cada push na branch
principal publica sozinho. O script `vercel-build` aplica as migrations
(`DATABASE_URL_UNPOOLED`, pooler de sessão), roda o seed (idempotente) e faz o
build. Backup diário por GitHub Action (`.github/workflows/backup.yml`).
Na Vercel, `TZ` é reservada: datas sempre com o fuso explícito no código.

---

## Estrutura

```
/app                  rotas do App Router, uma pasta por módulo
/components           compartilhados e shadcn/ui
/lib
  /db                 cliente Prisma e a extension de auditoria
  /auth               configuração do Auth.js
  /regras             cálculos de negócio, funções puras
/prisma
  schema.prisma
  /migrations
/docs
  BRD.md              documento de requisitos, fonte da verdade
```

`/lib/regras` concentra semana 7, dias úteis, tabelas de consumo e
rescisão. São funções puras, sem banco e sem interface. **São as únicas
que recebem teste automatizado** — e devem receber.

---

## Regras inegociáveis de implementação

### Nada se exclui (RN-86)
Nenhum registro do sistema pode ser apagado. Registros inválidos são
cancelados com justificativa obrigatória. Toda tabela tem
`cancelado_em`, `cancelado_por`, `cancelamento_justificativa`.

### Auditoria é camada central (RN-88)
Toda alteração grava autor, data/hora, valor anterior e valor novo.
Implementar como **Prisma Client extension** que intercepta `update` e
`delete`. Nunca repetir esse código tela a tela — uma hora alguém esquece,
e dado não registrado não se reconstrói.

Implementada em `lib/db/auditoria.ts`. Na prática:
- Leitura: `db` de `@/lib/db`. Escrita: `dbDaSessao()` de `@/lib/auth/sessao`
  (ou `dbComo(usuarioId)`). O cliente sem auditoria não é exportado.
- Várias escritas atômicas: `banco.transacao(async () => { ... })`.
- Sem escrita aninhada de relação e sem `$executeRaw` para escrita.
- Todo model novo entra no mapa `TABELAS` (o TypeScript obriga) e nas
  listas de CHECK/trigger da sua migration (ver a primeira migration).

### Dinheiro nunca é `number`
`0.1 + 0.2` não dá `0.3` em JavaScript. No cálculo de rescisão isso vira
centavo errado em documento assinado. Use `Decimal` no Prisma e decimal.js
na aplicação.

### Os três valores são distintos (RN-24 a RN-26)
- `valor_vendido` — o valor do contrato. Base do cálculo de rescisão.
- `valor_pago_aluna` — o total desembolsado, pode ser maior por taxas.
- `valor_liquido` — o que entrou na conta após taxas.

Nunca derive um do outro. O TypeScript deve impedir a troca.

### Os dois relógios são independentes (RN-27 a RN-29)
- `data_primeiro_pagamento` — governa arrependimento e rescisão.
- `data_primeiro_treino` — governa vigência e o ciclo de fases.

Armazenados separadamente. **Nunca derivados um do outro.**

### Semana 7 é calculada, não informada (RN-50)
Dia 42 após o início da fase → status "Semana 7".
Dia 60 sem entrega → status "Atrasada", com contagem de dias.
Acontece independentemente de a aluna avisar. É o coração do sistema.

### Troca e vigência contam em dias (decisão de 16/12/2026)
Muda RN-04, RN-28, RN-46 e RN-51 do BRD. Troca de 8 semanas = **60 dias**;
mês de plano = **30 dias** (4 meses = 120 dias = 2 fases; 6 = 3; 12 = 360
dias = 6). O contrato nunca passa das fases do plano, mesmo com troca
adiantada; prorrogação manual só dá fase extra a cada 60 dias inteiros.
Use `diasDoIntervalo`, `fimDaVigencia` e `limiteDeFases`
(`lib/regras/fases.ts`), nunca `semanas * 7`. Parcelas seguem mensais.

### Previsão original e prevista recalculada coexistem
Ao entregar o primeiro treino, o sistema grava as datas previstas de
todas as fases. **Essas datas nunca mudam** — servem ao contrato.
A cada entrega real, a próxima troca é recalculada a partir da data
efetiva — serve à operação. A diferença entre as duas é o indicador
de pontualidade.

### Perfil único por enquanto (decisão de 27/09/2026)
Existe só o perfil `administrador`, com acesso total (mais a conta técnica
`sistema`, que não faz login). Os perfis A/B/C da seção 2 do BRD entram
quando forem necessários. Mesmo assim, toda Server Action chama
`exigirPermissao(...)` — restringir depois não exige mexer nas telas.

### Permissão se verifica no servidor (RN-94)
No Server Action e no middleware, nunca só na interface. Ação que o
perfil não pode executar não aparece na tela.

### Toda listagem nasce paginada (RN-96, RN-97)
Funciona com 31 alunas e trava com 300. Índice na coluna filtrada desde
a primeira migration.

---

## Convenções de banco

- Tabelas e colunas em **português**, minúsculas, com underscore:
  `alunas`, `contratos`, `fases_treino`, `parcelas`, `auditoria`
- Toda tabela: `criado_em`, `criado_por`, `alterado_em`, `alterado_por`
- Monetário: `Decimal(10,2)`. Datas: `DateTime`. Nunca texto.
- Chaves estrangeiras declaradas, inclusive nas colunas de autoria

## Definições únicas dos números (auditoria de 04/12/2026)

O mesmo nome mostra o mesmo número em todas as telas. Ao criar tela nova,
use estas definições (e as funções citadas); nome diferente = conta diferente.

- **Ativo / carteira**: contrato mais recente em onboarding, ativo, pausado
  ou suspenso. **Em abandono** é grupo à parte. **Inativo**: encerrado,
  rescindido ou sem contrato. (`lib/regras/indicadores-alunos.ts`)
- **Recebido**: tudo o que entrou — principal + multa/juros, qualquer forma
  de pagamento, menos estornos — pela data do pagamento.
  (`lib/regras/vendas-por-mes.ts`, `lib/regras/fluxo.ts`)
- **Pago / Já pago**: só o principal das parcelas (par de **Falta**:
  pago + falta = devido); quando houver multa/juros, mostrar ao lado.
- **A receber / Falta**: saldo em aberto das parcelas (a vencer + vencido).
- **Vencido**: saldo das parcelas com vencimento antes de hoje.
- **Vence nos próximos 7 dias**: de hoje até hoje + 7 (`DIAS_VENCENDO`), com
  a data final escrita na tela.
- **Última fase**: fase atual é a última e a vigência ainda não acabou;
  vigência encerrada é outro grupo ("Vigência encerrada" / "Vencidos").
- **Saídas** (04/12/2026): despesas pagas, pela data do pagamento; a de
  pagamento automático conta como paga no vencimento. **A pagar**: manuais não
  pagas e automáticas ainda por vencer. (`lib/regras/despesas.ts`)
- **Entradas** (cartão, tabela, gráfico e saldo do Fluxo — uma base só): líquido na conta; o recebido ainda
  sem líquido conferido entra pelo bruto até a conferência.
  **Saldo** = entradas − saídas. **Previsto receber** = soma das parcelas com
  vencimento no mês.
- **Fim da vigência**: 1º treino + duração do plano (30 dias por mês) + dias de pausa médica +
  dias de prorrogação manual (`dias_pausados + dias_prorrogados` em toda
  chamada de `fimDaVigencia`/`situacaoVigencia`). Fases e previsão original não
  usam a prorrogação. **Fases que cabem** contam da próxima troca possível
  (hoje, se atrasada).
- **Onboarding parado (RN-42)**: falta item do checklist e passaram 15+ dias
  da venda. Checklist completo conta só o prazo de 7 dias úteis.

## Convenções de interface

- Idioma: português do Brasil, em tudo
- Fuso: `America/Sao_Paulo`
- Data: `dd/MM/yyyy`. Moeda: `R$ 1.234,56`
- Dois temas (decisão de 01/10/2026): **claro é o padrão**, escuro é
  opção (botão no rodapé do menu, guardado no cookie `tema`). As cores
  vivem só como variáveis em `app/globals.css` — nunca hex na tela.
  - Claro: fundo `#F4F6F9`, cards `#FFFFFF`, borda `#E3E8EF`,
    destaque `#4F46E5`, texto `#0F172A` / `#475569` / `#64748B`
  - Menu lateral escuro (`#0F1729`) nos dois temas; fonte Inter.
    Cartões com `shadow-xs`; títulos `font-semibold`; cabeçalho de tabela
    em caixa alta pequena sobre `bg-muted` (redesenho de 01/10/2026).
  - Menu lateral recolhível a ícones pelo sanduíche da barra superior
    (cookie `menu`, 30/11/2026).
- Telas principais do menu (30/11/2026): título só na barra superior
  (`CabecalhoPagina naBarraSuperior`), ações e abas sobem para a barra
  (`NaBarra`, `AbasTela`). Listagem nova nasce com `data-tela-fixa` no
  contêiner e `data-rolagem` na tabela/lista: filtros e cabeçalho congelados.
- Fichas (30/11/2026): situação como bolinha + texto (`PontoSituacao`,
  `SituacaoTexto`), nunca balão colorido; ações raras ou destrutivas no
  `MaisAcoes` (⋯); a ação principal do dia fica fixa no rodapé no celular
  (`data-acao-principal`). Listagens com tabela financeira têm "Exportar" CSV.
- Referências ao BRD (RN-xx, seção x) ficam no código e nos testes,
  **nunca no texto da tela** (decisão de 30/11/2026).
  - Escuro: fundo `#0D1421`, cards `#151E33`, borda `#23304D`,
    destaque `#6366F1`, texto `#EDF1F8` / `#8792AB` / `#6B7793`
- **A cor carrega significado fixo, nunca decorativo:**
  vermelho = atrasada · âmbar = semana 7 · verde = entregue · cinza = inativo.
  Escuro: `#F87171` / `#FBBF24` / `#34D399`. Claro: `#DC2626` / `#B45309` /
  `#047857` (tons mais fortes, legíveis sobre branco).
  Exceção pedida pelo usuário (04/12/2026): no Fluxo de caixa, **saídas em
  vermelho** e **saldo verde se positivo, vermelho se negativo**.
- Toda listagem tem estado vazio com texto explicando o que fazer
- Botões com altura mínima de 44px
- Precisa funcionar em celular: a fila de trocas e a ficha da aluna
  são usadas no telefone no dia a dia

---

## Ordem de construção

1. **Cadastros base** — planos, formas de pagamento, motivos, usuários
2. **Alunas + Contratos** — a espinha dorsal
3. **Onboarding** — checklist de 4 itens e entrega do treino inicial
4. **Fases de treino** — a dor nº 1; justifica o sistema sozinho
5. **Financeiro** — a dor nº 2
6. **Comercial** — funil de leads
7. **Painel e indicadores** — só quando houver dado real

A ordem foge do padrão "começar pela venda" de propósito. A venda é o
início cronológico, mas o fluxo principal é o ciclo de treino.
**Decisão de 28/09/2026:** Onboarding antes de Fases (o BRD o punha em 5º),
porque é a etapa logo após a venda e antecede a liberação do treino.

## Como trabalhar neste projeto

- **Uma tela por vez.** Termine, teste, aprove, só então avance.
- **Apresente o plano antes de implementar** mudanças estruturais
  (schema, migrations, camada de auditoria).
- **Não aceite "quase certo".** Pendência acumulada vira dívida.
- **Registre o que ficou para depois** em `docs/ADIADO.md`.
- **Nunca invente regra de negócio.** Se o BRD não responde, pergunte.
