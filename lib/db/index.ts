// Ponto de entrada do banco para o resto do sistema.
// Leitura: `db`. Escrita: `dbComo(usuarioId)` — ou `dbDaSessao()` em lib/auth.
// O cliente base (sem auditoria) não é exportado de propósito.
export { db, dbComo, ErroOperacaoProibida, type DbAuditado, type OpcoesTransacao } from "./auditoria";
export { registrarAcesso } from "./acessos";
