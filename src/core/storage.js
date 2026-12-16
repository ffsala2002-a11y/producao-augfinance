// ============================================================
// STORAGE — localStorage que nunca derruba o app.
// (modo privado, cota cheia ou JSON corrompido viram "valor padrão")
// ============================================================

export function ler(chave, padrao = null) {
  try {
    const bruto = localStorage.getItem(chave);
    return bruto === null ? padrao : JSON.parse(bruto);
  } catch {
    return padrao;
  }
}

export function gravar(chave, valor) {
  try {
    localStorage.setItem(chave, JSON.stringify(valor));
    return true;
  } catch {
    return false;
  }
}

export function remover(...chaves) {
  for (const c of chaves) {
    try { localStorage.removeItem(c); } catch { /* ignora */ }
  }
}

// Chaves usadas pelo app (um só lugar para não haver "string solta").
export const CHAVES = Object.freeze({
  usuario: 'usuario',
  carrinho: 'carrinho',
  produtos: 'produtos',
  garantias: 'garantias',
  imagens: 'imagens',
  baseVista: 'baseVista',   // última importação já vista neste aparelho
  vencimentoVisto: 'vencimentoVisto',   // último dia em que o aviso de vencimento foi mostrado
});