// ============================================================
// BUSCA — campo de pesquisa, lista de sugestões e botão voltar.
// ============================================================

import { html, renderizar, aoClicar, debounce, $ } from '../../core/dom.js';
import { moeda } from '../../core/format.js';
import { CONFIG } from '../../core/config.js';
import { ouvir } from '../../core/eventos.js';
import { pegarImagens } from '../../core/imagens.js';
import { listaProdutos } from './catalogo.js';
import { carrinho, adicionarCarrinho } from '../carrinho/carrinho.js';

const LOTE = 60;          // linhas desenhadas por vez (todas aparecem, conforme rola a lista)
let buscaAtual = 0;

// minúsculas e sem acento: "refrigeração" também é achado por "refrigeracao"
const normalizar = t => String(t ?? '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');

const qtdNoCarrinho = nce => carrinho.find(p => !p.emprestimo && p.nce === String(nce))?.quantidade ?? 0;

function linha(p) {
  const qtd = qtdNoCarrinho(p.nce);
  return html`
    <tr data-nce="${p.nce}" class="${qtd > 0 ? 'sugestao-no-carrinho' : ''}">
      <td><img class="img-sugestao" src="${CONFIG.IMAGEM_VAZIA}" loading="lazy" alt=""></td>
      <td>${p.nce}</td>
      <td><span class="descricao">${p.descricao}</span></td>
      <td><span class="preco">${moeda(p.preco)}</span></td>
      <td><span class="saldo">${p.saldo}</span></td>
      <td><span class="badge-carrinho ${qtd > 0 ? 'visivel' : ''}">${qtd > 0 ? `✓ ${qtd}` : ''}</span></td>
    </tr>`;
}

function atualizarBadge(tr) {
  const qtd = qtdNoCarrinho(tr.dataset.nce);
  const badge = tr.querySelector('.badge-carrinho');
  badge.textContent = qtd > 0 ? `✓ ${qtd}` : '';
  badge.classList.toggle('visivel', qtd > 0);
  tr.classList.toggle('sugestao-no-carrinho', qtd > 0);
}

export function iniciarBusca() {
  const campo = $('#busca');
  const caixa = $('#sugestoes');
  const corpo = $('#sugestoesBody');

  const fechar = () => {
    caixa.style.display = 'none';
    campo.value = '';
    campo.blur();
  };

  let resultado = [];   // TODOS os produtos que combinam com o texto digitado
  let desenhados = 0;

  // fotos só quando a linha entra na tela (evita milhares de buscas de uma vez)
  const observador = new IntersectionObserver(entradas => {
    for (const e of entradas) {
      if (!e.isIntersecting) continue;
      observador.unobserve(e.target);
      carregarFoto(e.target, buscaAtual);
    }
  }, { root: caixa, rootMargin: '200px' });

  async function carregarFoto(tr, id) {
    const fotos = await pegarImagens(tr.dataset.nce).catch(() => []);
    if (id !== buscaAtual || !fotos[0]) return;
    const img = tr.querySelector('img');
    img.addEventListener('error', () => { img.src = CONFIG.IMAGEM_VAZIA; }, { once: true });
    img.src = fotos[0];
  }

  function desenharLote() {
    if (desenhados >= resultado.length) return;
    const fim = Math.min(desenhados + LOTE, resultado.length);
    const antes = corpo.children.length;
    corpo.insertAdjacentHTML('beforeend', html`${resultado.slice(desenhados, fim).map(linha)}`.texto);
    desenhados = fim;
    [...corpo.children].slice(antes).forEach(tr => observador.observe(tr));
  }

  function buscar() {
    ++buscaAtual;
    const termos = normalizar(campo.value).split(/\s+/).filter(Boolean);

    observador.disconnect();
    corpo.replaceChildren();
    resultado = [];
    desenhados = 0;
    if (!termos.length) { caixa.style.display = 'none'; return; }

    // todas as palavras digitadas precisam aparecer (NCE, descrição, grupo ou cor)
    resultado = listaProdutos().filter(p => {
      const texto = normalizar(`${p.nce} ${p.descricao} ${p.grupo} ${p.cor}`);
      return termos.every(t => texto.includes(t));
    });

    if (!resultado.length) { caixa.style.display = 'none'; return; }

    caixa.scrollTop = 0;
    desenharLote();
    caixa.style.display = 'block';
    // entrada no histórico: o botão Voltar do Android fecha as sugestões
    if (!history.state?.sugestaoAberta) history.pushState({ sugestaoAberta: true }, '');
  }

  // chegando perto do fim da lista, desenha o próximo lote
  caixa.addEventListener('scroll', () => {
    if (caixa.scrollTop + caixa.clientHeight >= caixa.scrollHeight - 400) desenharLote();
  }, { passive: true });

  campo.addEventListener('input', debounce(buscar, 120));

  // toque numa linha → adiciona (lista continua aberta)
  aoClicar(corpo, 'tr[data-nce]', (tr, e) => {
    e.stopPropagation();
    const produto = listaProdutos().find(p => p.nce === tr.dataset.nce);
    if (!produto) return;
    adicionarCarrinho(produto);
    atualizarBadge(tr);
    tr.classList.add('sugestao-flash');
    setTimeout(() => tr.classList.remove('sugestao-flash'), 300);
  });

  // carrinho mudou por outro caminho (ex.: scanner) → badges em dia
  ouvir('carrinho:mudou', () => corpo.querySelectorAll('tr[data-nce]').forEach(atualizarBadge));

  // botão Voltar do Android
  window.addEventListener('popstate', () => {
    if (caixa.style.display !== 'none') {
      fechar();
      history.pushState(null, '');
    }
  });

  document.addEventListener('click', e => {
    if (!caixa.contains(e.target) && e.target !== campo) fechar();
  });

  $('#deleteInput')?.addEventListener('click', fechar);
}
