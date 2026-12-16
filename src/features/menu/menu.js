// ============================================================
// MENU LATERAL — loja, resumo da base, última atualização,
// importação local e sair.
// ============================================================

import { $ } from '../../core/dom.js';
import { dataHoraBR } from '../../core/format.js';
import { ouvir } from '../../core/eventos.js';
import * as sessao from '../../core/sessao.js';
import mostrarAlerta from '../../ui/alerta.js';
import { carregarCatalogo, garantiasSalvas } from '../produtos/catalogo.js';
import { limparCarrinho } from '../carrinho/carrinho.js';
import { sair } from '../acesso/guarda.js';
import { carregarBaseLocal, limparBaseLocal } from './baseLocal.js';

// ---------- Abrir / fechar ----------

function ligarGaveta() {
  const botaoAbrir = $('#btn-lateral');
  const gaveta = $('.menu-lateral');
  const fundo = $('.fundo');
  const barra = $('.bottom-bar');

  const alternar = aberto => {
    gaveta.classList.toggle('active-lateral', aberto);
    fundo.classList.toggle('active-fundo', aberto);
    botaoAbrir.classList.toggle('active-lateral', aberto);
    barra.classList.toggle('active-bar', aberto);
  };

  botaoAbrir.addEventListener('click', () => alternar(true));
  $('#btnCloseLateral').addEventListener('click', () => alternar(false));
  fundo.addEventListener('click', () => alternar(false));
}

// ---------- Dados da loja ----------

function ligarDadosLoja() {
  const s = sessao.obter();
  const nome = $('#nomeLoja');
  if (nome) nome.textContent = s?.sigla ?? '';

  ouvir('base:carregada', ({ produtos, garantias }) => {
    $('#totalProdutos').textContent = produtos.length;
    $('#totalSaldo').textContent = produtos.reduce((a, p) => a + (Number(p.saldo) || 0), 0);
    $('#totalGarantias').textContent = (garantias ?? garantiasSalvas()).length;
  });

  ouvir('loja:dados', ({ ultima_importacao }) => {
    const el = $('#dataImportacao');
    if (el) el.textContent = ultima_importacao ? dataHoraBR(ultima_importacao) : 'Nunca importado';
  });
}

// ---------- Importação local ----------

function ligarImportacaoLocal() {
  $('#btnSalvar')?.addEventListener('click', async () => {
    const p = $('#fileProdutos').files[0];
    const g = $('#fileGarantias').files[0];
    if (!p || !g) {
      mostrarAlerta('Você precisa selecionar os dois arquivos.', 'erro');
      return;
    }
    try {
      const n = await carregarBaseLocal(p, g);
      mostrarAlerta(`Base carregada (${n} produtos)`, 'sucesso');
      carregarCatalogo().catch(() => { });
    } catch (erro) {
      mostrarAlerta(erro.message || 'Não foi possível importar.', 'erro', 4000);
    }
  });

  $('#btnLimparBase')?.addEventListener('click', () => {
    limparBaseLocal();
    limparCarrinho();
    carregarCatalogo().catch(() => { });
    mostrarAlerta('Base e carrinho limpos.', 'info');
  });
}

export function iniciarMenu() {
  ligarGaveta();
  ligarDadosLoja();
  ligarImportacaoLocal();
  $('#btnLogout')?.addEventListener('click', () => sair());
}