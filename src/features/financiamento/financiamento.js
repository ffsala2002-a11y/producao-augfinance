// ============================================================
// CREDIÁRIO — seção "Crediário" (entrada, juros, parcelas).
// ============================================================

import { html, renderizar, aoClicar, $ } from '../../core/dom.js';
import { moeda, entradaNumero, limitar } from '../../core/format.js';
import { ouvir } from '../../core/eventos.js';
import { carrinho } from '../carrinho/carrinho.js';
import { acharGarantia } from '../produtos/catalogo.js';
import { estadoVazio } from '../../ui/estadoVazio.js';
import { totalGeral, simularCrediario } from './calculo.js';
import { lerSimulador } from './simulador.js';

let itemExpandido = -1;

// Último campo editado: 'valor' (R$) ou 'pct' (%). Se foi %, a entrada
// em R$ acompanha o total quando o carrinho muda.
let modoEntrada = 'valor';

// Mantém Entrada (R$) e Entrada (%) sincronizadas
function sincronizarEntrada(total) {
  const valorEl = $('#entrada');
  const pctEl = $('#entradaPct');
  if (!valorEl || !pctEl) return;

  if (modoEntrada === 'pct') {
    if (document.activeElement !== valorEl) {
      const pct = limitar(parseFloat(pctEl.value) || 0, 0, 100);
      valorEl.value = moeda(Math.round(total * pct) / 100);
    }
  } else if (document.activeElement !== pctEl) {
    const valor = entradaNumero(valorEl.value);
    pctEl.value = total > 0 && valor > 0
      ? String(+Math.min((valor / total) * 100, 100).toFixed(2))
      : '';
  }
}

function linhaParcela(o, { total, entrada, financiado, aberto }) {
  const { n, semJuros, valorParcela, totalComJuros, juros } = o;
  return html`
    <div class="financ-parcela-item" data-n="${n}">
      <div class="financ-parcela-row">
        ${!aberto && html`<span class="text-info">Clique aqui pra mais detalhes</span>`}

        <div class="financ-parcela-num ${semJuros ? 'sem-juros' : ''}">${n}x</div>

        <div class="financ-parcela-valores">
          <span class="financ-parcela-valor">${moeda(valorParcela)}</span>
          <span class="financ-parcela-sub">em até ${n}x</span>
        </div>

        <div class="financ-parcela-total">
          <span class="financ-parcela-total-val">${moeda(totalComJuros)}</span>
          <span class="financ-parcela-juros ${semJuros ? 'sem-juros-tag' : ''}">
            ${semJuros ? '✓ sem juros' : juros > 0 ? `+ juros ${moeda(juros)}` : 'sem juros'}
          </span>
        </div>
      </div>

      <div class="financ-parcela-detalhe ${aberto ? 'ativo' : ''}">
        <div class="financ-detalhe-item"><span>Valor avista</span><strong>${moeda(total)}</strong></div>
        <div class="financ-detalhe-item"><span>Entrada</span><strong>${moeda(entrada)}</strong></div>
        <div class="financ-detalhe-item"><span>Valor financiado</span><strong>${moeda(financiado)}</strong></div>
        <div class="financ-detalhe-item"><span>Parcelamento</span><strong>${n}x de ${moeda(valorParcela)}</strong></div>
        <div class="financ-detalhe-item"><span>Juros</span><strong>${juros > 0 ? moeda(juros) : 'Sem juros'}</strong></div>
        <div class="financ-detalhe-item total"><span>Total a pagar</span><strong>${moeda(totalComJuros)}</strong></div>
      </div>
    </div>`;
}

export function renderFinanciamento() {
  const lista = $('#financParcelasList');
  if (!lista) return;

  const total = totalGeral(carrinho, acharGarantia);
  const totalEl = $('#financTotalValor');
  if (totalEl) totalEl.textContent = moeda(total);

  sincronizarEntrada(total);

  if (!carrinho.length || !(total > 0)) {
    renderizar(lista, estadoVazio({
      texto: 'Adicione produtos ao carrinho para ver as opções de parcelamento do crediário.',
    }));
    return;
  }

  const sim = lerSimulador();
  const { financiado, opcoes } = simularCrediario({ total, ...sim });

  renderizar(lista, html`${opcoes.map(o =>
    linhaParcela(o, { total, entrada: sim.entrada, financiado, aberto: itemExpandido === o.n }))}`);
}

export function iniciarFinanciamento() {
  const entrada = $('#entrada');
  const entradaPct = $('#entradaPct');

  entrada?.addEventListener('input', () => {
    modoEntrada = 'valor';
    entrada.value = moeda(Number(entrada.value.replace(/\D/g, '')) / 100);
    renderFinanciamento();
  });

  entradaPct?.addEventListener('input', () => {
    modoEntrada = 'pct';
    if (parseFloat(entradaPct.value) > 100) entradaPct.value = '100';
    if (parseFloat(entradaPct.value) < 0) entradaPct.value = '0';
    renderFinanciamento();
  });

  ['#taxa', '#semJuros3x', '#parc18x'].forEach(sel => {
    const el = $(sel);
    el?.addEventListener(el.type === 'checkbox' ? 'change' : 'input', renderFinanciamento);
  });

  const lista = $('#financParcelasList');
  if (lista) {
    aoClicar(lista, '.financ-parcela-item', item => {
      const n = Number(item.dataset.n);
      itemExpandido = itemExpandido === n ? -1 : n;
      renderFinanciamento();
    });
  }

  ouvir('carrinho:mudou', renderFinanciamento);
  ouvir('base:carregada', renderFinanciamento);
  renderFinanciamento();
}
