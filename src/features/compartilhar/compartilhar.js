// ============================================================
// COMPARTILHAR — modal "Enviar" da barra inferior.
//   • Link da galeria: 1 botão envia TODOS os produtos
//   • Fotos baixadas: 1 botão por produto (Web Share API)
//   • Opcional: anexar plano de Crediário ou Cartão
// ============================================================

import { html, renderizar, aoClicar, $ } from '../../core/dom.js';
import { moeda } from '../../core/format.js';
import { CONFIG } from '../../core/config.js';
import { pegarImagens } from '../../core/imagens.js';
import mostrarAlerta from '../../ui/alerta.js';
import { carrinho, chaveDe } from '../carrinho/carrinho.js';
import { acharGarantia } from '../produtos/catalogo.js';
import { totalGeral, simularCrediario, simularCartao } from '../financiamento/calculo.js';
import { lerSimulador } from '../financiamento/simulador.js';
import { mensagemProduto, mensagemTodos } from './mensagens.js';

// Estado do modal (zera ao fechar)
const estado = { plano: null, modoFotos: false, fotos: {} };

const urlWhats = texto => `https://wa.me/?text=${encodeURIComponent(texto)}`;
const fotosReais = nce => (estado.fotos[nce] ?? []).filter(u => u !== CONFIG.IMAGEM_VAZIA);

// Plano escolhido, com os números atuais do simulador
function planoAtual() {
  if (estado.plano === 'crediario') {
    return { tipo: 'crediario', sim: lerSimulador(), total: totalGeral(carrinho, acharGarantia) };
  }
  if (estado.plano === 'cartao') {
    return { tipo: 'cartao', total: totalGeral(carrinho, acharGarantia) };
  }
  return null;
}

// ---------- Estrutura do modal (HTML fixo) ----------

function montarModal() {
  const modal = document.createElement('div');
  modal.id = 'modalCompartilhar';
  modal.className = 'modal-compartilhar';
  modal.innerHTML = `
    <div class="comp-box">
      <div class="comp-handle"></div>
      <button type="button" class="comp-fechar" id="fecharCompartilhar" aria-label="Fechar">✕</button>
      <p class="comp-titulo">Compartilhar Produtos</p>

      <div id="compProdutosList" class="comp-produtos-list"></div>

      <div class="comp-opcao-section">
        <p class="comp-pergunta">Como enviar as fotos?</p>
        <div class="comp-toggle-row">
          <button type="button" id="compModoLink" class="comp-toggle ativo" data-modo="link">
            <span class="comp-toggle-icon"><i class="fa-solid fa-link"></i></span><span>Link da galeria</span>
          </button>
          <button type="button" id="compModoFotos" class="comp-toggle" data-modo="fotos">
            <span class="comp-toggle-icon"><i class="fa-solid fa-images"></i></span><span>Fotos baixadas</span>
          </button>
        </div>
      </div>

      <div class="comp-opcao-section">
        <p class="comp-pergunta">Incluir plano de pagamento?</p>
        <div class="comp-toggle-row">
          <button type="button" id="compSemPlano" class="comp-toggle ativo" data-plano="">
            <span class="comp-toggle-icon"><i class="fa-solid fa-box"></i></span><span>Só os produtos</span>
          </button>
          <button type="button" id="compComPlano" class="comp-toggle" data-plano="crediario">
            <span class="comp-toggle-icon"><i class="fa-solid fa-calculator"></i></span><span>Crediário</span>
          </button>
          <button type="button" id="compComCartao" class="comp-toggle" data-plano="cartao">
            <span class="comp-toggle-icon"><i class="fa-solid fa-credit-card"></i></span><span>Cartão</span>
          </button>
        </div>
      </div>

      <div id="compPreviewPlano" class="comp-preview-plano" hidden>
        <div class="comp-plano-titulo">📋 Plano atual</div>
        <div id="compPlanoInfo" class="comp-plano-info"></div>
      </div>

      <!-- "Enviar todos": último elemento do modal, no fluxo normal de rolagem -->
      <div id="compEnviarTodosWrap" class="comp-enviar-todos-wrap" hidden></div>
    </div>`;
  document.body.appendChild(modal);
  return modal;
}

// ---------- Desenho ----------

function desenharProdutos() {
  const lista = $('#compProdutosList');
  renderizar(lista, html`${carrinho.map(p => html`
    <div class="comp-produto-item" data-nce="${p.nce}">
      <img src="${estado.fotos[p.nce]?.[0] ?? CONFIG.IMAGEM_VAZIA}" alt="">
      <div class="comp-produto-info">
        <span class="comp-prod-nome">${p.descricao}</span>
        <span class="comp-prod-preco">${moeda(p.preco * p.quantidade)}</span>
      </div>
      ${estado.modoFotos && html`
        <button type="button" class="btn-enviar-prod" data-chave="${chaveDe(p)}" title="Enviar foto">
          <i class="fa-regular fa-images"></i> Enviar fotos
        </button>`}
    </div>`)}`);

  desenharBotaoEnviarTodos();
}

// <a href> direto: o toque do usuário abre o WhatsApp sem bloqueio de popup
function desenharBotaoEnviarTodos() {
  const wrap = $('#compEnviarTodosWrap');
  if (estado.modoFotos || !carrinho.length) {
    wrap.hidden = true;
    wrap.replaceChildren();
    return;
  }

  const msg = mensagemTodos(carrinho, {
    garantiaDe: acharGarantia,
    temFoto: nce => fotosReais(nce).length > 0,
    baseUrl: CONFIG.BASE_URL,
    plano: planoAtual(),
  });

  renderizar(wrap, html`
    <a class="btn-enviar-todos" href="${urlWhats(msg)}" target="_blank" rel="noopener noreferrer">
      <i class="fa-brands fa-whatsapp"></i> Enviar todos (${carrinho.length})
    </a>`);
  wrap.hidden = false;
}

function desenharPreview() {
  const caixa = $('#compPreviewPlano');
  const info = $('#compPlanoInfo');
  const plano = planoAtual();
  caixa.hidden = !plano;
  if (!plano) return;

  if (plano.tipo === 'crediario') {
    const { opcoes } = simularCrediario({ total: plano.total, ...plano.sim });
    renderizar(info, html`${opcoes.map(o => html`
      <div class="plano-row">
        <span>${o.n}x${o.semJuros ? ' (sem juros)' : ''}</span>
        <strong>${moeda(o.valorParcela)}</strong>
      </div>`)}`);
    return;
  }

  const { opcoes } = simularCartao({ total: plano.total });
  const linha = o => html`
    <div class="plano-row">
      <span>${o.n}x${o.n === 1 ? ' (à vista)' : ''}</span><strong>${moeda(o.valorParcela)}</strong>
    </div>`;
  renderizar(info, html`
    <div class="comp-plano-titulo comp-plano-sub">🟢 Sem juros (1x–6x)</div>
    ${opcoes.filter(o => o.semJuros).map(linha)}
    <div class="comp-plano-titulo comp-plano-sub">🔴 Com juros 2,94% a.m. (7x–12x)</div>
    ${opcoes.filter(o => !o.semJuros).map(linha)}`);
}

function atualizarTudo() {
  $('#compModoLink').classList.toggle('ativo', !estado.modoFotos);
  $('#compModoFotos').classList.toggle('ativo', estado.modoFotos);
  $('#compSemPlano').classList.toggle('ativo', !estado.plano);
  $('#compComPlano').classList.toggle('ativo', estado.plano === 'crediario');
  $('#compComCartao').classList.toggle('ativo', estado.plano === 'cartao');
  desenharPreview();
  desenharProdutos();
}

// ---------- Envio individual com fotos (Web Share API) ----------

async function enviarComFotos(p, botao) {
  if (!navigator.canShare) {
    mostrarAlerta('Navegador não suporta compartilhamento de fotos.', 'erro', 3000);
    return;
  }

  const original = botao.innerHTML;
  botao.textContent = '⏳';
  botao.disabled = true;

  try {
    const arquivos = [];
    for (const url of fotosReais(p.nce)) {
      try {
        const blob = await (await fetch(url)).blob();
        const ext = blob.type.includes('png') ? 'png' : 'jpg';
        arquivos.push(new File([blob], `${p.nce}_${arquivos.length + 1}.${ext}`, { type: blob.type }));
      } catch { /* ignora a foto que falhar */ }
    }

    const plano = planoAtual();
    const texto = mensagemProduto(p, {
      garantiaDe: acharGarantia,
      plano: plano?.tipo === 'crediario' ? { tipo: 'crediario', sim: plano.sim } : plano,
    });
    const dados = arquivos.length ? { text: texto, files: arquivos } : { text: texto };

    if (!navigator.canShare(dados)) {
      mostrarAlerta('Não foi possível compartilhar neste dispositivo.', 'erro', 3000);
      return;
    }

    await navigator.share(dados);
    botao.textContent = '✅';
    setTimeout(() => { botao.innerHTML = original; }, 2000);
    return;
  } catch (erro) {
    if (erro.name !== 'AbortError') mostrarAlerta('Erro ao compartilhar. Tente o modo link.', 'erro', 3000);
  } finally {
    botao.disabled = false;
  }
  botao.innerHTML = original;
}

// ---------- Abrir / fechar ----------

async function abrir() {
  if (!carrinho.length) {
    mostrarAlerta('Adicione produtos ao carrinho primeiro', 'erro', 3000);
    return;
  }

  const modal = $('#modalCompartilhar');
  renderizar($('#compProdutosList'), html`<p>Carregando imagens...</p>`);
  modal.classList.add('active');

  estado.fotos = {};
  await Promise.all(carrinho.map(async p => {
    estado.fotos[p.nce] = await pegarImagens(p.nce).catch(() => [CONFIG.IMAGEM_VAZIA]);
  }));

  atualizarTudo();
}

function fechar() {
  $('#modalCompartilhar')?.classList.remove('active');
  estado.plano = null;
  estado.modoFotos = false;
  atualizarTudo();
}

export function iniciarCompartilhar() {
  if ($('#modalCompartilhar')) return;
  const modal = montarModal();

  $('#fecharCompartilhar').addEventListener('click', fechar);
  modal.addEventListener('click', e => { if (e.target === modal) fechar(); });

  aoClicar(modal, '[data-modo]', b => {
    estado.modoFotos = b.dataset.modo === 'fotos';
    atualizarTudo();
  });

  aoClicar(modal, '[data-plano]', b => {
    estado.plano = b.dataset.plano || null;
    atualizarTudo();
  });

  aoClicar(modal, '.btn-enviar-prod', b => {
    const p = carrinho.find(x => chaveDe(x) === b.dataset.chave);
    if (p) enviarComFotos(p, b);
  });

  aoClicar(document, '#btnCompartilharFinanc', abrir);
}
