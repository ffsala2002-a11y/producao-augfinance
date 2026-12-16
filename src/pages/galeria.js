// ============================================================
// PÁGINA GALERIA — carrossel público de fotos de um produto.
// Link: galeria.html?nce=123456&desc=Nome%20do%20produto
// Tudo que vem da URL é tratado como TEXTO (nunca como HTML).
// ============================================================

import { pegarImagensReais } from '../core/imagens.js';
import { criar, $, $$ } from '../core/dom.js';

const params = new URLSearchParams(window.location.search);
const nce = (params.get('nce') ?? '').trim();
const descricao = (params.get('desc') ?? '').trim().slice(0, 120) || 'Produto';
const NCE_VALIDO = /^[A-Za-z0-9_-]{1,20}$/;

const el = {
  carregando: $('#carregando'), erro: $('#erro'), topo: $('#topo'), topoDesc: $('#topoDesc'),
  palco: $('#palco'), trilho: $('#trilho'), contador: $('#contador'),
  pontos: $('#pontos'), rodape: $('#rodape'), esq: $('#setaEsq'), dir: $('#setaDir'),
};

let fotos = [];
let indice = 0;

function mostrarErro() {
  el.carregando.hidden = true;
  el.erro.hidden = false;
}

async function iniciar() {
  if (!NCE_VALIDO.test(nce)) return mostrarErro();

  el.topoDesc.textContent = descricao;

  try {
    fotos = await pegarImagensReais(nce);
  } catch {
    fotos = [];
  }
  if (!fotos.length) return mostrarErro();

  fotos.forEach(src => {
    const img = criar('img', { src, alt: descricao, draggable: false, referrerPolicy: 'no-referrer' });
    img.addEventListener('error', () => img.closest('.galeria-slide')?.classList.add('quebrada'));
    el.trilho.append(criar('div', { class: 'galeria-slide' }, img));
    el.pontos.append(criar('span', { class: 'galeria-ponto' }));
  });

  const varias = fotos.length > 1;
  el.esq.hidden = el.dir.hidden = el.pontos.hidden = !varias;
  el.carregando.hidden = true;
  el.topo.hidden = el.palco.hidden = el.rodape.hidden = false;
  atualizar();
}

function atualizar() {
  el.trilho.style.transition = 'transform .3s ease';
  el.trilho.style.transform = `translateX(-${indice * 100}%)`;
  el.contador.textContent = `${indice + 1} / ${fotos.length}`;
  $$('.galeria-ponto', el.pontos).forEach((p, i) => p.classList.toggle('ativo', i === indice));
}

const ir = delta => { indice = (indice + delta + fotos.length) % fotos.length; atualizar(); };
el.esq.addEventListener('click', () => ir(-1));
el.dir.addEventListener('click', () => ir(1));
document.addEventListener('keydown', e => {
  if (e.key === 'ArrowLeft') ir(-1);
  if (e.key === 'ArrowRight') ir(1);
});

// ---------- Deslizar com o dedo ----------
let x0 = 0, y0 = 0, arrastando = false;

el.palco.addEventListener('touchstart', e => {
  x0 = e.touches[0].clientX;
  y0 = e.touches[0].clientY;
  arrastando = true;
}, { passive: true });

el.palco.addEventListener('touchmove', e => {
  if (!arrastando) return;
  const dx = e.touches[0].clientX - x0;
  const dy = e.touches[0].clientY - y0;
  if (Math.abs(dx) > Math.abs(dy)) {
    el.trilho.style.transition = 'none';
    el.trilho.style.transform = `translateX(-${indice * 100 - (dx / el.palco.offsetWidth) * 100}%)`;
  }
}, { passive: true });

el.palco.addEventListener('touchend', e => {
  if (!arrastando) return;
  arrastando = false;
  const diff = x0 - e.changedTouches[0].clientX;
  if (diff > 50 && indice < fotos.length - 1) indice++;
  else if (diff < -50 && indice > 0) indice--;
  atualizar();
});

iniciar();
