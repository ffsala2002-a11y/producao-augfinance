// ============================================================
// CARROSSEL — galeria de fotos do produto (tela cheia).
// ============================================================

import { CONFIG } from '../../core/config.js';
import { criar, $ } from '../../core/dom.js';

let indice = 0;
let fotos = [];
let arrastando = false;
let x0 = 0;
let ligado = false;

function atualizar() {
  const trilho = $('#carrosselTrack');
  if (trilho) {
    trilho.style.transition = 'transform 0.3s ease';
    trilho.style.transform = `translateX(-${indice * 100}%)`;
  }
  const contador = $('#carrosselContador');
  if (contador) contador.textContent = `${indice + 1} / ${fotos.length}`;
  document.querySelectorAll('.indicadores-galeria .indicador')
    .forEach((d, i) => d.classList.toggle('ativo', i === indice));
}

function fechar() {
  const modal = $('#modalCarrossel');
  if (modal) modal.style.display = 'none';
  arrastando = false;
}

function ligarEventos() {
  if (ligado) return;
  ligado = true;

  const trilho = $('#carrosselTrack');
  $('#fecharModal')?.addEventListener('click', fechar);

  $('#setaEsq')?.addEventListener('click', () => {
    indice = (indice - 1 + fotos.length) % fotos.length;
    atualizar();
  });
  $('#setaDir')?.addEventListener('click', () => {
    indice = (indice + 1) % fotos.length;
    atualizar();
  });

  trilho?.addEventListener('touchstart', e => {
    x0 = e.touches[0].clientX;
    arrastando = true;
  }, { passive: true });

  trilho?.addEventListener('touchmove', e => {
    if (!arrastando) return;
    const dx = e.touches[0].clientX - x0;
    const deslocamento = indice * 100 - (dx / trilho.parentElement.offsetWidth) * 100;
    trilho.style.transition = 'none';
    trilho.style.transform = `translateX(-${deslocamento}%)`;
  }, { passive: true });

  trilho?.addEventListener('touchend', e => {
    if (!arrastando) return;
    arrastando = false;
    const diff = x0 - e.changedTouches[0].clientX;
    if (diff > 50 && indice < fotos.length - 1) indice++;
    else if (diff < -50 && indice > 0) indice--;
    atualizar();
  });
}

export async function abrirCarrossel(nce, nome, buscarFotos) {
  const todas = await buscarFotos();
  fotos = todas.filter(f => f && f !== CONFIG.IMAGEM_VAZIA);
  if (!fotos.length) return;

  const modal = $('#modalCarrossel');
  const trilho = $('#carrosselTrack');
  if (!modal || !trilho) return;

  ligarEventos();

  const titulo = $('#carrosselNome');
  if (titulo) titulo.textContent = nome;

  trilho.replaceChildren(...fotos.map(src => {
    const img = criar('img', { class: 'img-carrossel', src, alt: nome });
    img.addEventListener('error', () => { img.src = CONFIG.IMAGEM_VAZIA; });
    return img;
  }));

  const pontos = $('#indicadores');
  pontos?.replaceChildren(...fotos.map((_, i) =>
    criar('div', { class: 'indicador' + (i === 0 ? ' ativo' : '') })));

  const varias = fotos.length > 1 ? 'flex' : 'none';
  $('#setaEsq').style.display = varias;
  $('#setaDir').style.display = varias;

  indice = 0;
  atualizar();
  modal.style.display = 'flex';
}
