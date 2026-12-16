// ============================================================
// CARTÃO DE CRÉDITO — seção "Cartão" (1x a 12x).
// ============================================================

import { html, renderizar, aoClicar, $ } from '../../core/dom.js';
import { moeda } from '../../core/format.js';
import { ouvir } from '../../core/eventos.js';
import { carrinho } from '../carrinho/carrinho.js';
import { acharGarantia } from '../produtos/catalogo.js';
import { estadoVazio } from '../../ui/estadoVazio.js';
import { totalGeral, simularCartao, CARTAO } from '../financiamento/calculo.js';
import { lerSimulador } from '../financiamento/simulador.js';

let itemExpandido = -1;

function linhaParcela(o, { total, entrada, financiado, aberto }) {
  const { n, semJuros, valorParcela, totalComJuros, juros } = o;
  return html`
    <div class="cartao-parcela-item" data-n="${n}">
      <div class="cartao-parcela-row">
        ${!aberto && html`<span class="text-info">Clique aqui pra mais detalhes</span>`}

        <div class="cartao-num ${semJuros ? 'sem-juros' : 'com-juros'}">${n}x</div>

        <div class="cartao-parcela-valores">
          <span class="cartao-parcela-valor">${moeda(valorParcela)}</span>
          <span class="cartao-parcela-sub">${semJuros ? 'sem juros' : `${CARTAO.TAXA_MENSAL}% a.m.`}</span>
        </div>

        <div class="cartao-parcela-direita">
          <span class="cartao-parcela-total">${moeda(totalComJuros)}</span>
          <span class="cartao-parcela-juros-tag ${semJuros ? 'sem' : 'com'}">
            ${semJuros ? '✓ sem juros' : `+ ${moeda(juros)}`}
          </span>
        </div>
      </div>

      <div class="cartao-detalhe ${aberto ? 'ativo' : ''}">
        Valor do produto: <strong>${moeda(total)}</strong><br>
        Entrada: <strong>${moeda(entrada)}</strong><br>
        Financiado: <strong>${moeda(financiado)}</strong><br>
        ${n === 1
          ? html`À vista no cartão: <strong>${moeda(valorParcela)}</strong>`
          : html`${n}x de <strong>${moeda(valorParcela)}</strong>`}<br>
        Total a pagar: <strong>${moeda(totalComJuros)}</strong>
        ${juros > 0 && html`<br>Juros cobrados: <strong>${moeda(juros)}</strong>`}
      </div>
    </div>`;
}

export function renderCartao() {
  const lista = $('#cartaoParcelasList');
  if (!lista) return;

  const total = totalGeral(carrinho, acharGarantia);
  const totalEl = $('#cartaoTotalValor');
  if (totalEl) totalEl.textContent = moeda(total);

  if (!carrinho.length || total === 0) {
    renderizar(lista, estadoVazio({
      texto: 'Adicione produtos ao carrinho para simular o parcelamento no cartão de crédito.',
    }));
    return;
  }

  // A entrada digitada no Crediário também abate o valor no cartão
  const { entrada } = lerSimulador();
  const { financiado, opcoes } = simularCartao({ total, entrada });

  renderizar(lista, html`${opcoes.map(o =>
    linhaParcela(o, { total, entrada, financiado, aberto: itemExpandido === o.n }))}`);
}

export function iniciarCartao() {
  const lista = $('#cartaoParcelasList');
  if (lista) {
    aoClicar(lista, '.cartao-parcela-item', item => {
      const n = Number(item.dataset.n);
      itemExpandido = itemExpandido === n ? -1 : n;
      renderCartao();
    });
  }

  ouvir('carrinho:mudou', renderCartao);
  ouvir('base:carregada', renderCartao);

  // Ao entrar na aba, recalcula com o carrinho/entrada atuais
  ouvir('rota:mudou', ({ rota }) => {
    if (rota !== 'cartao') return;
    itemExpandido = -1;
    renderCartao();
  });

  renderCartao();
}
