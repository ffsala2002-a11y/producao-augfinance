// ============================================================
// EVENTOS — barramento mínimo para os módulos conversarem sem
// importar uns aos outros (evita dependência circular).
//
//   emitir('carrinho:mudou')           quem mudou o carrinho avisa
//   ouvir('carrinho:mudou', render)    quem precisa reagir escuta
//
// Eventos do app:
//   carrinho:mudou   — itens/quantidades/garantias/seguro mudaram
//   base:carregada   — produtos/garantias (re)carregados  { produtos }
//   rota:mudou       — troca de seção da barra inferior   { rota }
//   sessao:encerrada — sessão inválida/expirada           { motivo }
// ============================================================

const ouvintes = new Map();

export function ouvir(evento, fn) {
  if (!ouvintes.has(evento)) ouvintes.set(evento, new Set());
  ouvintes.get(evento).add(fn);
  return () => ouvintes.get(evento)?.delete(fn);   // devolve "cancelar"
}

export function emitir(evento, dados) {
  ouvintes.get(evento)?.forEach(fn => {
    try { fn(dados); } catch (erro) { console.error(`[eventos] ${evento}`, erro); }
  });
}
