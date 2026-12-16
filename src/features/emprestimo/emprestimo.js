// ============================================================
// EMPRÉSTIMO — busca um produto nas bases das OUTRAS lojas e
// coloca no carrinho atual, com as garantias da loja de origem.
//
// É só um empréstimo de item: não soma nem subtrai saldo de
// nenhuma base. Ao apagar do carrinho ele some, sem rastro.
// ============================================================

import { html, renderizar, aoClicar, debounce, $ } from '../../core/dom.js';
import { moeda } from '../../core/format.js';
import { api } from '../../core/api.js';
import mostrarAlerta from '../../ui/alerta.js';
import { carrinho, adicionarCarrinho, chaveDe } from '../carrinho/carrinho.js';
import { ouvir } from '../../core/eventos.js';
import { sair } from '../acesso/guarda.js';

let resultado = [];
let pedido = 0;

const chaveItem = p => `${p.nce}@${p.loja_sigla}`;
const qtdNoCarrinho = p => carrinho.find(x => chaveDe(x) === chaveItem(p))?.quantidade ?? 0;

function linha(p) {
  const qtd = qtdNoCarrinho(p);
  const temGarantia = p.g1 > 0 || p.g2 > 0;
  return html`
    <button type="button" class="emp-item ${qtd ? 'no-carrinho' : ''}" data-chave="${chaveItem(p)}">
      <span class="emp-loja">${p.loja_sigla}</span>
      <span class="emp-info">
        <span class="emp-desc">${p.descricao}</span>
        <span class="emp-meta">NCE ${p.nce} | Saldo na loja: <strong>${p.saldo}</strong>${temGarantia ? ' | Com garantia' : ''}</span>
      </span>
      <span class="emp-preco">
        ${moeda(p.preco)}
        <span class="emp-add">${qtd ? `No carrinho: ${qtd}` : 'Adicionar'}</span>
      </span>
    </button>`;
}

function desenhar(msg = '') {
  const lista = $('#empLista');
  if (msg) { renderizar(lista, html`<p class="emp-vazio">${msg}</p>`); return; }
  renderizar(lista, html`${resultado.map(linha)}`);
}

async function buscar(termo) {
  const id = ++pedido;
  termo = termo.trim();
  if (termo.length < 2) { resultado = []; desenhar('Digite o NCE ou parte do nome do produto.'); return; }

  desenhar('Buscando nas outras lojas...');
  try {
    const dados = await api.buscarOutrasLojas(termo);
    if (id !== pedido) return;                       // chegou uma busca mais nova
    resultado = Array.isArray(dados) ? dados : [];
    desenhar(resultado.length ? '' : 'Nenhum produto encontrado nas outras lojas.');
    if (resultado.length) desenhar();
  } catch (erro) {
    if (id !== pedido) return;
    if (erro.sessaoInvalida) { sair(); return; }
    desenhar(erro.rede ? 'Sem conexão. A busca em outras lojas precisa de internet.' : 'Não foi possível buscar agora.');
  }
}

export function abrirEmprestimo() {
  $('#modalEmprestimo').classList.add('active');
  const campo = $('#empBusca');
  campo.value = '';
  resultado = [];
  desenhar('Digite o NCE ou parte do nome do produto.');
  setTimeout(() => campo.focus(), 120);
}

export function fecharEmprestimo() {
  $('#modalEmprestimo')?.classList.remove('active');
}

export function iniciarEmprestimo() {
  if ($('#modalEmprestimo')) return;

  const modal = document.createElement('div');
  modal.id = 'modalEmprestimo';
  modal.className = 'modal-emprestimo';
  modal.innerHTML = `
    <div class="emp-box" role="dialog" aria-modal="true" aria-label="Item de outra loja">
      <div class="emp-topo">
        <div>
          <h2>Item de outra loja</h2>
          <p>Vai para o carrinho como empréstimo. O saldo de nenhuma base muda.</p>
        </div>
        <button type="button" class="emp-fechar" id="empFechar" aria-label="Fechar">
          <i class="fa-solid fa-xmark"></i>
        </button>
      </div>
      <div class="emp-campo">
        <i class="fa-solid fa-magnifying-glass"></i>
        <input id="empBusca" type="search" placeholder="NCE ou nome do produto" autocomplete="off" enterkeyhint="search">
      </div>
      <div class="emp-lista" id="empLista"></div>
    </div>`;
  document.body.appendChild(modal);

  modal.addEventListener('click', e => { if (e.target === modal) fecharEmprestimo(); });
  $('#empFechar').addEventListener('click', fecharEmprestimo);
  $('#empBusca').addEventListener('input', debounce(e => buscar(e.target.value), 350));

  aoClicar($('#empLista'), '.emp-item', botao => {
    const p = resultado.find(x => chaveItem(x) === botao.dataset.chave);
    if (!p) return;
    adicionarCarrinho({
      nce: p.nce, descricao: p.descricao, grupo: p.grupo, cor: p.cor,
      saldo: p.saldo, preco: p.preco,
      emprestimo: { loja: p.loja_sigla, lojaNome: p.loja_nome, saldo: p.saldo, g1: p.g1, g2: p.g2 },
    });
    mostrarAlerta(`Adicionado do estoque da ${p.loja_sigla}.`, 'sucesso', 1800);
    botao.classList.add('no-carrinho');
    botao.querySelector('.emp-add').textContent = `No carrinho: ${qtdNoCarrinho(p)}`;
  });

  // carrinho mudou (ex.: item apagado) → lista em dia
  ouvir('carrinho:mudou', () => { if (modal.classList.contains('active') && resultado.length) desenhar(); });

  // botão do menu lateral: fecha a gaveta e abre a busca
  $('#btnEmprestimo')?.addEventListener('click', () => {
    $('#btnCloseLateral')?.click();
    abrirEmprestimo();
  });

  // Voltar do Android fecha o modal
  window.addEventListener('popstate', () => {
    if (modal.classList.contains('active')) { fecharEmprestimo(); history.pushState(null, ''); }
  });
}
