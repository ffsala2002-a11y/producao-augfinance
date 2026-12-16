// ============================================================
// MENSAGENS — monta o texto enviado no WhatsApp.
// Funções puras: dados entram, texto sai.
// ============================================================

import { moeda } from '../../core/format.js';
import { simularCrediario, simularCartao } from '../financiamento/calculo.js';

const LINHA_CURTA = '━━━━━━━━━━━━━━━━';
const LINHA_LONGA = '━━━━━━━━━━━━━━━━━━━━━━━━━';
const ASSINATURA = '\n_AUG Finance_ ✨';

export function linkGaleria(baseUrl, p) {
  return `${baseUrl}/page/galeria/galeria.html?nce=${encodeURIComponent(p.nce)}&desc=${encodeURIComponent(p.descricao)}`;
}

function linhaPreco(p) {
  return moeda(p.preco) + (p.quantidade > 1 ? ` × ${p.quantidade}` : '') + '\n';
}

function linhaGarantia(p, garantiaDe) {
  if (p.garantia !== 1 && p.garantia !== 2) return '';
  const g = garantiaDe(p.nce, p);
  if (!g) return '';
  const valor = (p.garantia === 1 ? g.g1 : g.g2) * p.quantidade;
  return `🛡️ GE ${p.garantia}: ${moeda(valor)}\n`;
}

function textoCrediario(titulo, sep, { total, sim }) {
  const { opcoes } = simularCrediario({ total, ...sim });
  let msg = `\n${sep}\n${titulo}\n`;
  if (sim.entrada > 0) msg += `💵 Entrada: ${moeda(sim.entrada)}\n`;
  for (const o of opcoes) {
    msg += `${o.n}x de ${moeda(o.valorParcela)}${o.semJuros ? ' (sem juros)' : ''}\n`;
  }
  return msg;
}

// ---------- UM produto (envio com fotos) ----------
//   plano: null | { tipo: 'crediario', sim } | { tipo: 'cartao' }
export function mensagemProduto(p, { garantiaDe, plano, link = null }) {
  let msg = `🛒 *${p.descricao}*\n${linhaPreco(p)}${linhaGarantia(p, garantiaDe)}`;
  if (link) msg += `🖼️ Ver fotos: ${link}\n`;

  const total = p.preco * p.quantidade;

  if (plano?.tipo === 'crediario') {
    msg += textoCrediario('💳 *Crediário*', LINHA_CURTA, { total, sim: plano.sim });
  }

  if (plano?.tipo === 'cartao') {
    const { opcoes } = simularCartao({ total });
    msg += `\n${LINHA_CURTA}\n🏦 *Cartão*\n🟢 Sem juros:\n`;
    for (const o of opcoes.filter(x => x.semJuros)) {
      msg += `  ${o.n}x de ${moeda(o.valorParcela)}${o.n === 1 ? ' (à vista)' : ''}\n`;
    }
    msg += '🔴 Com juros:\n';
    for (const o of opcoes.filter(x => !x.semJuros)) {
      msg += `  ${o.n}x de ${moeda(o.valorParcela)}\n`;
    }
  }

  return msg + ASSINATURA;
}

// ---------- TODOS os produtos (modo link) ----------
//   temFoto(nce) → boolean (só põe o link da galeria se houver foto)
export function mensagemTodos(itens, { garantiaDe, temFoto, baseUrl, plano }) {
  let msg = '🛒 *Produtos selecionados*\n';

  itens.forEach((p, i) => {
    msg += `\n*${i + 1}. ${p.descricao}*\n${linhaPreco(p)}${linhaGarantia(p, garantiaDe)}`;
    if (temFoto(p.nce)) msg += `🖼️ Ver fotos: ${linkGaleria(baseUrl, p)}\n`;
  });

  if (plano?.tipo === 'crediario') {
    msg += textoCrediario('💳 *Plano de Pagamento (Crediário)*', LINHA_LONGA, plano);
  }

  if (plano?.tipo === 'cartao') {
    const { opcoes } = simularCartao({ total: plano.total });
    msg += `\n${LINHA_LONGA}\n🏦 *Parcelamento no Cartão*\n\n🟢 Sem juros:\n`;
    for (const o of opcoes.filter(x => x.semJuros)) {
      msg += `  ${o.n}x de ${moeda(o.valorParcela)}${o.n === 1 ? ' (à vista)' : ''}\n`;
    }
    msg += '\n🔴 Com juros:\n';
    for (const o of opcoes.filter(x => !x.semJuros)) {
      msg += `  ${o.n}x de ${moeda(o.valorParcela)}, (com juros)\n`;
    }
  }

  return msg + ASSINATURA;
}
