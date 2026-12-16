// ============================================================
// FORMAT — números, moeda, datas. Funções puras (sem DOM).
// ============================================================

const BRL = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });

export function moeda(v) {
  const n = Number(v);
  return BRL.format(Number.isFinite(n) ? n : 0);
}

// Compatibilidade com o nome antigo
export const fmt = moeda;

export function percentual(v, casas = 2) {
  const n = Number(v);
  return `${(Number.isFinite(n) ? n : 0).toFixed(casas).replace('.', ',')}%`;
}

// "1.234,56" | "1,234.56" | "R$ 99,90" → 1234.56
export function parsePrecoSeguro(v) {
  let s = String(v ?? '').replace(/[^\d.,]/g, '');
  const lc = s.lastIndexOf(',');
  const ld = s.lastIndexOf('.');

  if (lc > ld) s = s.replace(/\./g, '').replace(',', '.');
  else if (ld > lc) s = s.replace(/,/g, '');

  const n = Number(s);
  return Number.isFinite(n) ? n : 0;
}

// Campo de entrada em R$ ("R$ 1.500,00") → 1500
export function entradaNumero(str) {
  return Number(String(str ?? '').replace(/[^\d]/g, '')) / 100 || 0;
}

export function dataBR(valor) {
  const d = new Date(valor);
  return Number.isNaN(d.getTime()) ? '—' : d.toLocaleDateString('pt-BR');
}

// Timestamps do banco chegam em UTC (às vezes sem o "Z").
export function dataHoraBR(valor) {
  if (!valor) return '—';
  const texto = String(valor);
  const d = new Date(/[zZ]|[+-]\d{2}:?\d{2}$/.test(texto) ? texto : `${texto}Z`);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleString('pt-BR', {
    timeZone: 'America/Sao_Paulo',
    day: '2-digit', month: '2-digit', year: 'numeric',
    hour: '2-digit', minute: '2-digit',
  });
}

// Limita um número a um intervalo (e troca NaN pelo mínimo).
export function limitar(n, min, max) {
  const v = Number(n);
  if (!Number.isFinite(v)) return min;
  return Math.min(max, Math.max(min, v));
}
