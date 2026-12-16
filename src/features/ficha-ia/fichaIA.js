// ============================================================
// FICHA TÉCNICA IA
//  • Botão "Ficha IA" nos cards do carrinho
//  • Se a ficha do NCE já existe no banco: lê (sem gastar IA)
//  • Se não existe: chama a Edge Function (que confere a sessão)
// ============================================================

import { CONFIG } from '../../core/config.js';
import { api } from '../../core/api.js';
import { obter as sessaoAtual } from '../../core/sessao.js';
import { esc, urlHttps } from '../../core/dom.js';
import { ouvir } from '../../core/eventos.js';

const IA_ENDPOINT = `${CONFIG.SUPABASE_URL}/functions/v1/ficha-tecnica-ia`;

const HEADERS_ANON = {
  apikey: CONFIG.SUPABASE_ANON_KEY,
  Authorization: `Bearer ${CONFIG.SUPABASE_ANON_KEY}`,
};

// Evita "metralhar" a IA: no mínimo 15 s entre gerações novas.
const INTERVALO_GERACAO_MS = 15_000;
let ultimaGeracao = 0;

let produtoAtualIA = null;
let imagemAtualIA = '';

const por = id => document.getElementById(id);


// ─── Helpers ─────────────────────────────────────────────────

const escapeHtml = esc;

function asArray(v) {
  if (Array.isArray(v)) return v.filter(x => x != null && x !== '');
  if (v == null || v === '') return [];
  return [typeof v === 'object' ? JSON.stringify(v) : String(v)];
}

// RPCs e Edge Functions podem devolver a ficha dentro de um envelope.
function normalizarFicha(valor) {
  let atual = valor;
  for (let i = 0; i < 4 && atual && typeof atual === 'object'; i++) {
    if (atual.ficha && typeof atual.ficha === 'object') { atual = atual.ficha; continue; }
    if (atual.data && typeof atual.data === 'object' && !atual.nome) { atual = atual.data; continue; }
    if (atual.result && typeof atual.result === 'object' && !atual.nome) { atual = atual.result; continue; }
    if (atual.ficha_tecnica && typeof atual.ficha_tecnica === 'object') { atual = atual.ficha_tecnica; continue; }
    break;
  }
  return atual && typeof atual === 'object' ? atual : null;
}

// ─── Modal ───────────────────────────────────────────────────

function openModal() {
  const modal = por('modalFichaTecnicaIA');
  if (!modal) return;
  modal.removeAttribute('hidden');
  modal.setAttribute('aria-hidden', 'false');
  document.body.classList.add('ia-modal-open');
}

function closeModal() {
  const modal = por('modalFichaTecnicaIA');
  if (!modal) return;
  modal.setAttribute('hidden', '');
  modal.setAttribute('aria-hidden', 'true');
  document.body.classList.remove('ia-modal-open');
}

// ✅ style.display evita conflito com .ia-state { display: flex }
function setState(state) {
  // Atualiza display E hidden: o atributo hidden pode continuar ativo
  // mesmo quando o CSS da classe define display:flex/block.
  const estados = [
    ['iaFichaLoading', 'loading', 'flex'],
    ['iaFichaErro', 'error', 'flex'],
    ['iaFichaConteudo', 'content', 'block'],
  ];
  for (const [id, nome, display] of estados) {
    const el = por(id);
    if (!el) continue;
    const ativo = state === nome;
    el.hidden = !ativo;
    el.style.display = ativo ? display : 'none';
  }
}

function resetContent() {
  ['iaFichaProduto', 'iaFichaResumo', 'iaFichaConfianca'].forEach(id => {
    const el = por(id); if (el) el.textContent = '';
  });
  ['iaFichaBadges', 'iaFichaMeta', 'iaFichaDestaques', 'iaFichaSpecs',
    'iaFichaConteudoEmbalagem', 'iaFichaCompatibilidade',
    'iaFichaObservacoes', 'iaFichaFontes'].forEach(id => {
      const el = por(id); if (el) el.innerHTML = '';
    });
}

// ─── Render ──────────────────────────────────────────────────

function renderList(targetId, values, emptyText = 'Não informado') {
  const el = por(targetId);
  if (!el) return;
  const list = asArray(values);
  el.innerHTML = list.length
    ? list.map(item => `<li>${escapeHtml(item)}</li>`).join('')
    : `<li class="ia-empty">${escapeHtml(emptyText)}</li>`;
}

function renderFicha(data, produto, imagem, fromCache = false) {
  resetContent();

  const nome = data.nome || produto.descricao || 'Produto';

  if (por('iaFichaTitulo')) por('iaFichaTitulo').textContent = 'Ficha técnica';
  if (por('iaFichaProduto')) por('iaFichaProduto').textContent = nome;
  if (por('iaFichaResumo')) por('iaFichaResumo').textContent = data.resumo || '';

  const img = por('iaFichaImagem');
  if (img) {
    img.src = imagem || '';
    img.alt = nome;
    img.style.display = imagem ? 'block' : 'none';
  }

  // Badge: ficha do banco vs gerada agora
  const badge = por('iaFichaCacheBadge');
  if (badge) {
    badge.style.display = fromCache ? 'inline-flex' : 'none';
    badge.textContent = '✓ Ficha salva';
    badge.title = 'Carregada do banco — sem consumo de tokens. Clique em "Atualizar ficha" para regenerar.';
  }

  // Badges categoria/marca/modelo
  const badges = [];
  if (data.categoria) badges.push(`<span>${escapeHtml(data.categoria)}</span>`);
  if (data.marca) badges.push(`<span>${escapeHtml(data.marca)}</span>`);
  if (data.modelo) badges.push(`<span>${escapeHtml(data.modelo)}</span>`);
  if (por('iaFichaBadges')) por('iaFichaBadges').innerHTML = badges.join('');

  // Meta
  const meta = [
    ['NCE', produto.nce || '—'],
    ['Grupo', produto.grupo || '—'],
    ['Cor', produto.cor || '—'],
    ['Estoque', produto.saldo ?? '—'],
  ];
  if (por('iaFichaMeta'))
    por('iaFichaMeta').innerHTML = meta.map(([l, v]) => `
      <div class="ia-meta-item">
        <span>${escapeHtml(l)}</span>
        <strong>${escapeHtml(v)}</strong>
      </div>`).join('');

  // Destaques
  const destaques = asArray(data.destaques);
  if (por('iaFichaDestaques'))
    por('iaFichaDestaques').innerHTML = destaques.length
      ? destaques.map(d => `
          <div class="ia-highlight">
            <i class="fa-solid fa-check"></i>
            <span>${escapeHtml(d)}</span>
          </div>`).join('')
      : '<div class="ia-highlight ia-empty"><i class="fa-solid fa-minus"></i><span>Não informado</span></div>';

  // Especificações
  const specs = data.especificacoes || {};
  const specEntries = Object.entries(specs)
    .filter(([, v]) => v != null && String(v).trim() !== '' && String(v) !== 'Não informado')
    .map(([k, v]) => [k, typeof v === 'object' ? JSON.stringify(v) : String(v)]);
  if (por('iaFichaSpecs'))
    por('iaFichaSpecs').innerHTML = specEntries.length
      ? specEntries.map(([k, v]) => `
          <div class="ia-spec">
            <span>${escapeHtml(k)}</span>
            <strong>${escapeHtml(v)}</strong>
          </div>`).join('')
      : '<div class="ia-spec ia-empty"><span>Especificações</span><strong>Não informado</strong></div>';

  renderList('iaFichaConteudoEmbalagem', data.conteudo_embalagem);
  renderList('iaFichaCompatibilidade', data.compatibilidade);
  renderList('iaFichaObservacoes', data.observacoes);

  // Fontes
  const fontes = Array.isArray(data.fontes) ? data.fontes : [];
  if (por('iaFichaFontes'))
    por('iaFichaFontes').innerHTML = fontes.length
      ? fontes.filter(f => urlHttps(f?.url)).map(f => `
          <a href="${escapeHtml(urlHttps(f.url))}" target="_blank" rel="noopener noreferrer">
            <i class="fa-solid fa-arrow-up-right-from-square"></i>
            <span>${escapeHtml(f.titulo || urlHttps(f.url))}</span>
          </a>`).join('')
      : '<span class="ia-empty">Nenhuma fonte externa registrada.</span>';

  if (por('iaFichaConfianca'))
    por('iaFichaConfianca').textContent =
      `${data.confianca || 'Não avaliada'}. Confirme dados críticos com o fabricante.`;
}

// ─── Banco de dados (leitura anon) ───────────────────────────

/** Set com os NCEs que já têm ficha salva (consulta pela sessão do vendedor). */
let consultaEmAndamento = { chave: '', promessa: null };

async function buscarNcesComFicha(nces) {
  const validos = [...new Set(nces.filter(Boolean))].slice(0, 200);
  if (!validos.length) return new Set();

  // mesma lista já sendo consultada (vários renders seguidos) → reaproveita a chamada
  const chave = validos.join(',');
  if (consultaEmAndamento.chave === chave && consultaEmAndamento.promessa) {
    return consultaEmAndamento.promessa;
  }

  const promessa = api.fichasExistentes(validos)
    .then(lista => new Set((lista || []).map(String)))
    .catch(() => new Set())
    .finally(() => { if (consultaEmAndamento.promessa === promessa) consultaEmAndamento = { chave: '', promessa: null }; });

  consultaEmAndamento = { chave, promessa };
  return promessa;
}

/** Lê a ficha de um NCE direto do banco (sem gastar IA). */
async function lerFichaDoCache(nce) {
  const resposta = await api.ficha(nce);
  const ficha = normalizarFicha(resposta);
  if (!ficha || (!ficha.nome && !ficha.especificacoes && !ficha.resumo)) {
    throw new Error('Ficha não encontrada ou formato inesperado no banco.');
  }
  return ficha;
}

// ─── Botões do carrinho ──────────────────────────────────────

/**
 * Chame após renderizar os cards do carrinho.
 * Consulta o banco em lote e atualiza o visual de cada botão.
 */
export async function inicializarBotoesFicha() {
  const cards = document.querySelectorAll('.item[data-nce]');
  if (!cards.length) return;

  const nces = [...cards].map(c => c.dataset.nce).filter(Boolean);
  const comFicha = await buscarNcesComFicha(nces);

  cards.forEach(card => {
    const nce = card.dataset.nce;
    const btn = card.querySelector('.btn-ficha-ia');
    if (!btn) return;

    if (nce && comFicha.has(nce)) {
      btn.dataset.modo = 'cache';
      btn.title = 'Ver ficha técnica salva';
      btn.setAttribute('aria-label', 'Ver ficha técnica');

      const label = btn.querySelector('.btn-ficha-label');
      if (label) label.textContent = 'Ver Ficha';

      const icon = btn.querySelector('i');
      if (icon) icon.className = 'fa-solid fa-file-lines';

    } else {
      btn.dataset.modo = 'gerar';
      btn.title = 'Gerar ficha técnica com IA';
      btn.setAttribute('aria-label', 'Gerar ficha técnica com IA');

      const label = btn.querySelector('.btn-ficha-label');
      if (label) label.textContent = 'Ficha IA';

      const icon = btn.querySelector('i');
      if (icon) icon.className = 'fa-solid fa-wand-magic-sparkles';
    }
  });
}

// ─── Geração via Edge Function ───────────────────────────────

async function gerarFichaTecnica(produto, imagem = '', forceRefresh = false) {
  produtoAtualIA = produto;
  imagemAtualIA = imagem || '';

  openModal();
  setState('loading');

  try {
    const espera = INTERVALO_GERACAO_MS - (Date.now() - ultimaGeracao);
    if (espera > 0) {
      throw new Error(`Aguarde ${Math.ceil(espera / 1000)} s para gerar outra ficha.`);
    }
    ultimaGeracao = Date.now();

    const s = sessaoAtual();
    if (!s) throw new Error('Sessão encerrada. Entre novamente.');

    const response = await fetch(IA_ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...HEADERS_ANON },
      body: JSON.stringify({
        produto: {
          descricao: produto.descricao || '',
          nce: produto.nce || '',
          grupo: produto.grupo || '',
          cor: produto.cor || '',
          saldo: produto.saldo ?? null,
        },
        forceRefresh,
        // a função do servidor confere a sessão antes de gastar IA
        sessao: { tokenId: s.tokenId, sessionKey: s.sessionKey },
      }),
    });

    let payload = {};
    try { payload = await response.json(); }
    catch { throw new Error('O servidor retornou uma resposta inválida.'); }

    if (!response.ok)
      throw new Error(payload.error || `Erro ${response.status} ao consultar a IA.`);

    const ficha = normalizarFicha(payload);
    if (!ficha || (!ficha.nome && !ficha.especificacoes && !ficha.resumo && !ficha.destaques)) {
      throw new Error(payload.error || 'Resposta da IA sem ficha técnica reconhecível.');
    }

    renderFicha(ficha, produto, imagemAtualIA, payload.cache === true || payload.cached === true);
    setState('content');

    // Após gerar e salvar, atualiza o botão do card para "Ver Ficha"
    if (!payload.cache && produto.nce) {
      const card = document.querySelector(`.item[data-nce="${CSS.escape(produto.nce)}"]`);
      const btn = card?.querySelector('.btn-ficha-ia');
      if (btn) {
        btn.dataset.modo = 'cache';
        const label = btn.querySelector('.btn-ficha-label');
        if (label) label.textContent = 'Ver Ficha';
        const icon = btn.querySelector('i');
        if (icon) icon.className = 'fa-solid fa-file-lines';
      }
    }

  } catch (error) {
    if (por('iaFichaErroTexto'))
      por('iaFichaErroTexto').textContent =
        error?.message || 'Não foi possível gerar a ficha técnica.';
    setState('error');
  }
}

// ─── Abre ficha a partir de um card ──────────────────────────

async function abrirFichaDoCard(card, forceRefresh = false) {
  const nce = card?.dataset.nce || '';
  const btn = card?.querySelector('.btn-ficha-ia');
  const modo = btn?.dataset.modo || 'gerar';

  const produto = {
    nce,
    descricao: card.dataset.descricao || '',
    grupo: card.dataset.grupo || '',
    cor: card.dataset.cor || '',
    saldo: card.dataset.saldo === '' ? null : Number(card.dataset.saldo),
  };
  if (!nce) throw new Error('Produto não encontrado no carrinho.');

  const img = card.querySelector('.img-produto')?.src || '';

  if (modo === 'cache' && !forceRefresh) {
    // Tem ficha → lê direto do banco sem chamar Groq
    openModal();
    setState('loading');
    try {
      const ficha = await lerFichaDoCache(nce);
      produtoAtualIA = produto;
      imagemAtualIA = img;
      renderFicha(ficha, produto, img, true);
      setState('content');
    } catch {
      // Cache falhou → gera normalmente
      await gerarFichaTecnica(produto, img);
    }
  } else {
    await gerarFichaTecnica({ ...produto }, img, forceRefresh);
  }
}

// ─── Listeners globais ────────────────────────────────────────

function ligarCliques() {
  document.addEventListener('click', async event => {

    // Botão de ficha nos cards
    const btnFicha = event.target.closest('.btn-ficha-ia');
    if (btnFicha) {
      event.preventDefault();
      event.stopPropagation();

      const card = btnFicha.closest('.item');
      if (!card) return;

      btnFicha.disabled = true;
      btnFicha.classList.add('loading');

      try {
        await abrirFichaDoCard(card);
      } catch (error) {
        openModal();
        if (por('iaFichaErroTexto'))
          por('iaFichaErroTexto').textContent = error.message || 'Erro ao abrir a ficha.';
        setState('error');
      } finally {
        btnFicha.disabled = false;
        btnFicha.classList.remove('loading');
      }
      return;
    }

    // Botão "Atualizar ficha" (forceRefresh)
    if (event.target.closest('#iaFichaAtualizar')) {
      event.preventDefault();
      if (produtoAtualIA) await gerarFichaTecnica(produtoAtualIA, imagemAtualIA, true);
      return;
    }
  });
}

function ligarModal() {
  por('fecharFichaTecnicaIA')?.addEventListener('click', closeModal);
  document.querySelector('[data-ia-close]')?.addEventListener('click', closeModal);

  por('iaFichaTentarNovamente')?.addEventListener('click', () => {
    if (produtoAtualIA) gerarFichaTecnica(produtoAtualIA, imagemAtualIA);
  });

  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && !por('modalFichaTecnicaIA')?.hasAttribute('hidden'))
      closeModal();
  });
}

export function iniciarFichaIA() {
  ligarCliques();
  ligarModal();
  // sempre que a lista do carrinho é redesenhada, atualiza "Ficha IA" / "Ver Ficha"
  ouvir('carrinho:renderizado', () => { inicializarBotoesFicha(); });
}

export { gerarFichaTecnica };
