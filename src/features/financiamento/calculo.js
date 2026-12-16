// ============================================================
// CÁLCULO — regras de preço e parcelamento.
// Funções PURAS (sem DOM, sem localStorage): recebem dados e
// devolvem números. Fácil de testar e de reaproveitar.
// ============================================================

import { valorSeguro } from '../seguro/seguro.js';

// Regras do cartão de crédito
export const CARTAO = Object.freeze({
  PARCELAS_MAX: 12,
  SEM_JUROS_ATE: 6,        // 1x a 6x sem juros
  TAXA_MENSAL: 2.94,       // % a.m. de 7x a 12x
});

// Regras do crediário
export const CREDIARIO = Object.freeze({
  TAXA_PADRAO: 9.9,        // % a.m.
  SEM_JUROS_ATE: 3,        // opção "até 3x sem juros"
  PARCELAS_MAX: 12,
  PARCELAS_MAX_ESTENDIDO: 18,
});

// ---------- Totais do carrinho ----------

export const totalProdutos = itens =>
  itens.reduce((soma, p) => soma + p.preco * p.quantidade, 0);

// Garantia estendida escolhida (GE 1 / GE 2). garantiaDe(nce) → { g1, g2 } | null
export function totalGarantias(itens, garantiaDe) {
  return itens.reduce((soma, p) => {
    const g = garantiaDe(p.nce, p);
    if (!g) return soma;
    if (p.garantia === 1) return soma + g.g1 * p.quantidade;
    if (p.garantia === 2) return soma + g.g2 * p.quantidade;
    return soma;
  }, 0);
}

export const totalSeguros = itens =>
  itens.reduce((soma, p) => soma + valorSeguro(p), 0);

// Total que o cliente paga à vista: produtos + garantias + seguros
export const totalGeral = (itens, garantiaDe) =>
  totalProdutos(itens) + totalGarantias(itens, garantiaDe) + totalSeguros(itens);

// ---------- Parcelamento (Tabela Price) ----------

// Fator multiplicado pelo valor financiado para obter a parcela.
export function coeficiente(taxaMensalPct, n) {
  const i = Number(taxaMensalPct) / 100;
  if (!i) return 1 / n;
  const fator = Math.pow(1 + i, n);
  return (i * fator) / (fator - 1);
}

// Uma opção de parcelamento
export function parcelar(financiado, n, taxaMensalPct) {
  const exata = financiado * coeficiente(taxaMensalPct, n);
  // Parcelas sem centavos (ex.: 123,80 → 124). O "1x sem juros" é o próprio
  // valor à vista, então não é arredondado. Para sempre arredondar pra cima,
  // troque Math.round por Math.ceil.
  const valorParcela = (n === 1 && !taxaMensalPct) ? exata : Math.round(exata);
  const totalComJuros = valorParcela * n;
  return {
    n,
    taxa: taxaMensalPct,
    semJuros: !taxaMensalPct,
    valorParcela,
    totalComJuros,
    juros: totalComJuros - financiado,
  };
}

// Crediário: lista de 1x até "max"x
export function simularCrediario({ total, entrada = 0, taxa = CREDIARIO.TAXA_PADRAO, semJuros3x = false, max = CREDIARIO.PARCELAS_MAX }) {
  const financiado = Math.max(total - entrada, 0);
  const opcoes = [];
  for (let n = 1; n <= max; n++) {
    const semJuros = semJuros3x && n <= CREDIARIO.SEM_JUROS_ATE;
    opcoes.push({ ...parcelar(financiado, n, semJuros ? 0 : taxa), semJuros });
  }
  return { financiado, opcoes };
}

// Cartão: 1x a 12x (6 primeiras sem juros)
export function simularCartao({ total, entrada = 0 }) {
  const financiado = Math.max(total - entrada, 0);
  const opcoes = [];
  for (let n = 1; n <= CARTAO.PARCELAS_MAX; n++) {
    const semJuros = n <= CARTAO.SEM_JUROS_ATE;
    opcoes.push({ ...parcelar(financiado, n, semJuros ? 0 : CARTAO.TAXA_MENSAL), semJuros });
  }
  return { financiado, opcoes };
}
