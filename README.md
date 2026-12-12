# Sistema de Gestão — Método ZM

Sistema interno da consultoria. Regras de negócio em `docs/BRD.md`;
orientações de implementação em `CLAUDE.md`; pendências em `docs/ADIADO.md`.

## Ambiente local

Requisitos: Node 22+, pnpm, PostgreSQL.

Nesta máquina o PostgreSQL 18 é portátil, em `%LOCALAPPDATA%\pgsql-portatil`
(sem serviço do Windows; a senha do usuário `postgres` está em
`senha-postgres.txt` na mesma pasta). Ele não sobe sozinho após reiniciar:

```bash
pnpm db:iniciar             # também: db:parar, db:estado
```

Primeira configuração:

```bash
cp .env.example .env        # preencher DATABASE_URL, AUTH_SECRET e SEED_ADMIN_*
pnpm install                # também gera o cliente Prisma
pnpm db:migrate             # aplica as migrations
pnpm db:seed                # cadastros base (idempotente)
pnpm dev
```

## Verificação

```bash
pnpm typecheck
pnpm lint
pnpm test                   # regras de cálculo (lib/regras)
```

## Produção (Vercel + Supabase)

- Publicação: todo push na branch `main` do GitHub vira uma nova versão no
  ar. A Vercel roda `pnpm vercel-build`: migrations → seed → build.
- Banco no Supabase (região São Paulo), usado só como PostgreSQL: a Data API
  fica desligada, porque o sistema não a usa e as tabelas não têm RLS.
- Variáveis do projeto na Vercel: `DATABASE_URL` (Supabase → Connect →
  Transaction pooler, porta 6543) e `DATABASE_URL_UNPOOLED` (Session pooler,
  porta 5432), `AUTH_SECRET`, `AUTH_TRUST_HOST=true`
  e, só até o primeiro login, `SEED_ADMIN_NOME`, `SEED_ADMIN_EMAIL` e
  `SEED_ADMIN_SENHA`. Não definir `TZ` (reservada na Vercel).
- Backup: GitHub → Actions → "Backup do banco", todo dia às 03:00; o arquivo
  fica 90 dias em "Artifacts". Para gerar um na hora: "Run workflow".
- Restaurar um backup num banco vazio:

```bash
pg_restore --no-owner --no-privileges --dbname "URL_DO_BANCO" gestao-zm-AAAA-MM-DD.dump
```
