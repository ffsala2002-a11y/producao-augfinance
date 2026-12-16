// ============================================================
// CARRINHO — estado + tela da lista de produtos escolhidos.
//
// Quem muda o carrinho chama notificar(); quem precisa reagir
// (crediário, cartão, enviar) escuta 'carrinho:mudou'. Este
// módulo NÃO importa financiamento/cartão (sem ciclo).
// ============================================================

import { ler, gravar, CHAVES } from '../../core/storage.js';
import { html, renderizar, aoClicar, $ } from '../../core/dom.js';
import { moeda, limitar } from '../../core/format.js';
import { CONFIG } from '../../core/config.js';
import { emitir, ouvir } from '../../core/eventos.js';
import { pegarImagens } from '../../core/imagens.js';
import { estadoVazio } from '../../ui/estadoVazio.js';
import { acharGarantia } from '../produtos/catalogo.js';
import { isCelular, abrirSeguro, valorSeguro, nomeSeguro, seguroExiste, iniciarSeguro } from '../seguro/seguro.js';
import { abrirCarrossel } from './carrossel.js';

const QTD_MAX = 999;

// ---------- Estado ----------

// Aceita só o formato esperado: dado corrompido ou adulterado no
// localStorage não vira preço/quantidade absurda nem quebra a tela.
function sanear(lista) {
  if (!Array.isArray(lista)) return [];
  return lista
    .map(p => ({
      descricao: String(p?.descricao ?? ''),
      nce: String(p?.nce ?? ''),
      grupo: String(p?.grupo ?? ''),
      cor: String(p?.cor ?? ''),
      saldo: Number(p?.saldo) || 0,
      preco: Math.max(0, Number(p?.preco) || 0),
      quantidade: Math.round(limitar(p?.quantidade, 1, QTD_MAX)),
      garantia: [1, 2].includes(Number(p?.garantia)) ? Number(p.garantia) : 0,
      seguro: seguroExiste(p?.seguro) ? p.seguro : null,
      emprestimo: sanearEmprestimo(p?.emprestimo),
    }))
    .filter(p => p.nce);
}

// Item emprestado de outra loja: vive só no carrinho, nunca mexe em saldo.
function sanearEmprestimo(e) {
  if (!e || !e.loja) return null;
  return {
    loja: String(e.loja),
    lojaNome: String(e.lojaNome ?? e.loja),
    saldo: Number(e.saldo) || 0,
    g1: Math.max(0, Number(e.g1) || 0),
    g2: Math.max(0, Number(e.g2) || 0),
  };
}

// Identifica a linha do carrinho: o mesmo NCE da loja e de outra loja são linhas diferentes.
export const chaveDe = p => (p.emprestimo ? `${p.nce}@${p.emprestimo.loja}` : p.nce);

export const carrinho = sanear(ler(CHAVES.carrinho, []));

export function salvarCarrinho() {
  gravar(CHAVES.carrinho, carrinho);
}

// Avisa o app inteiro (com um pequeno atraso para juntar várias mudanças).
let timer;
function notificar() {
  salvarCarrinho();
  clearTimeout(timer);
  timer = setTimeout(() => emitir('carrinho:mudou', { itens: carrinho }), 10);
}

export function adicionarCarrinho(produto) {
  const nce = String(produto?.nce ?? '');
  if (!nce) return;

  const emprestimo = sanearEmprestimo(produto?.emprestimo);
  const chave = emprestimo ? `${nce}@${emprestimo.loja}` : nce;
  const existente = carrinho.find(p => chaveDe(p) === chave);
  if (existente) {
    existente.quantidade = Math.min(QTD_MAX, existente.quantidade + 1);
  } else {
    carrinho.push(...sanear([{ ...produto, emprestimo, quantidade: 1, garantia: 0, seguro: null }]));
  }
  notificar();
}

export function limparCarrinho() {
  carrinho.length = 0;
  notificar();
}

function remover(chave) {
  const i = carrinho.findIndex(p => chaveDe(p) === chave);
  if (i >= 0) carrinho.splice(i, 1);
}

// Quando a base é (re)carregada, o preço do carrinho acompanha a tabela:
// evita vender com preço antigo (ou alterado à mão no aparelho).
function reconciliar({ produtos }) {
  if (!produtos?.length || !carrinho.length) return;
  const porNce = new Map(produtos.map(p => [p.nce, p]));
  let mudou = false;

  for (const item of carrinho) {
    if (item.emprestimo) continue;               // emprestado: não segue a base desta loja
    const atual = porNce.get(item.nce);
    if (!atual) continue;
    for (const campo of ['descricao', 'grupo', 'cor', 'saldo', 'preco']) {
      if (item[campo] !== atual[campo]) { item[campo] = atual[campo]; mudou = true; }
    }
  }
  if (mudou) notificar();
}

// ---------- Imagens (cache por NCE) ----------

const cacheImagens = new Map();
async function imagensDe(nce) {
  if (!cacheImagens.has(nce)) cacheImagens.set(nce, pegarImagens(nce).catch(() => [CONFIG.IMAGEM_VAZIA]));
  return cacheImagens.get(nce);
}

// ---------- Tela ----------

function cartaItem(p) {
  const g = acharGarantia(p.nce, p);
  const valorG1 = g ? g.g1 * p.quantidade : 0;
  const valorG2 = g ? g.g2 * p.quantidade : 0;
  const totalItem = p.preco * p.quantidade;
  const celular = isCelular(p);

  return html`
    <div class="item ${p.emprestimo ? 'item-emprestado' : ''}" data-nce="${p.nce}" data-chave="${chaveDe(p)}" data-descricao="${p.descricao}"
         data-grupo="${p.grupo}" data-cor="${p.cor}" data-saldo="${p.saldo}">
      <div>
        <div class="box-img-card">
          <img class="img-produto" src="${CONFIG.IMAGEM_VAZIA}" data-nce="${p.nce}" alt="">
        </div>

        <div class="box-descricao">
          <p class="descricao">${p.descricao}</p>
          <button type="button" class="btn-ficha-ia" data-modo="gerar" title="Gerar ficha técnica com IA">
            <i class="fa-solid fa-wand-magic-sparkles"></i>
            <span class="btn-ficha-label">Ficha IA</span>
          </button>
        </div>

        <div class="info-produto">
          <small class="NCE">NCE: <span>${p.nce}</span></small>
          <small class="grupo">Grupo: <strong>${p.grupo || '-'}</strong></small>
          ${p.emprestimo
            ? html`<small class="saldo">Saldo na ${p.emprestimo.loja}: <strong>${p.emprestimo.saldo}</strong></small>`
            : html`<small class="saldo">Saldo: <strong>${p.saldo ?? '-'}</strong></small>`}
          <small class="cor">🎨: ${p.cor || '-'}</small>
        </div>

        <div class="box-quantidade">
          <div class="quantidade">Quantidade: <span>${p.quantidade}</span></div>
          <div class="buttons">
            <button type="button" class="btn-minus" data-acao="menos" aria-label="Diminuir">−</button>
            <button type="button" class="btn-plus" data-acao="mais" aria-label="Aumentar">+</button>
          </div>
        </div>

        <div class="garantia-item">
          <button type="button" class="btn-garantia ${p.garantia === 1 ? 'ativo' : ''}" data-acao="garantia" data-valor="1">
            <span class="description">🛡️ GE 1</span><span>${moeda(valorG1)}</span>
          </button>
          <button type="button" class="btn-garantia ${p.garantia === 2 ? 'ativo' : ''}" data-acao="garantia" data-valor="2">
            <span class="description">🛡️ GE 2</span><span>${moeda(valorG2)}</span>
          </button>
        </div>

        ${celular && html`
          <button type="button" class="btn-seguro-celular ${p.seguro ? 'selecionado' : ''}" data-acao="seguro">
            ${p.seguro ? `✓ ${nomeSeguro(p)}` : '🛡️ Opções de Seguro'}
            ${p.seguro && html`<span class="seguro-valor-mini">${moeda(valorSeguro(p))}</span>`}
          </button>`}

        <div>
          <strong class="valor-total"><span>Preço</span> ${moeda(totalItem)}</strong>
        </div>
      </div>

      ${p.emprestimo && html`<span class="selo-emprestimo"><i class="fa-solid fa-right-left"></i> Emprestado de ${p.emprestimo.loja}</span>`}
      <button type="button" class="btn-apagar" data-acao="apagar" aria-label="Remover item">
        <i class="fa-solid fa-trash"></i>
      </button>
    </div>`;
}

export function render() {
  const lista = $('#lista');
  if (!lista) return;

  if (!carrinho.length) {
    renderizar(lista, estadoVazio({
      texto: 'Busque um produto pelo nome ou NCE para começar a montar a simulação.',
      botao: 'Buscar produtos',
    }));
    emitir('carrinho:renderizado');
    return;
  }

  renderizar(lista, html`${carrinho.map(cartaItem)}`);

  // fotos entram depois, sem travar a tela
  lista.querySelectorAll('.img-produto').forEach(async img => {
    const fotos = await imagensDe(img.dataset.nce);
    img.src = fotos[0] || CONFIG.IMAGEM_VAZIA;
  });

  emitir('carrinho:renderizado');
}

// ---------- Ações (um listener só para a lista inteira) ----------

function ligarAcoes() {
  const lista = $('#lista');
  if (!lista) return;

  // foto quebrada → imagem padrão (substitui o onerror inline)
  lista.addEventListener('error', e => {
    if (e.target.matches?.('.img-produto') && e.target.src !== CONFIG.IMAGEM_VAZIA) {
      e.target.src = CONFIG.IMAGEM_VAZIA;
    }
  }, true);

  // toque na foto → galeria
  aoClicar(lista, '.img-produto', img => {
    abrirCarrossel(img.dataset.nce, img.closest('.item')?.dataset.descricao ?? '', () => imagensDe(img.dataset.nce));
  });

  aoClicar(lista, '[data-acao]', botao => {
    const chave = botao.closest('.item')?.dataset.chave;
    const p = carrinho.find(x => chaveDe(x) === chave);
    if (!p) return;

    switch (botao.dataset.acao) {
      case 'mais':
        p.quantidade = Math.min(QTD_MAX, p.quantidade + 1);
        break;
      case 'menos':
        if (p.quantidade > 1) p.quantidade--; else remover(chave);
        break;
      case 'garantia': {
        const v = Number(botao.dataset.valor);
        p.garantia = p.garantia === v ? 0 : v;
        break;
      }
      case 'seguro':
        abrirSeguro(p, escolhido => {
          p.seguro = escolhido || null;
          notificar();
        });
        return;                                  // só notifica quando escolher
      case 'apagar':
        remover(chave);
        break;
      default:
        return;
    }
    notificar();
  });
}

export function iniciarCarrinho() {
  iniciarSeguro();
  ligarAcoes();
  ouvir('carrinho:mudou', render);
  ouvir('base:carregada', reconciliar);
  render();
}
