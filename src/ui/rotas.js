// ============================================================
// ROTAS — troca de seção (Produtos / Crediário / Cartão) pela
// barra inferior. Cada botão aponta para uma seção por
// data-rota="id-da-seção". Sem onclick no HTML, sem globais.
// ============================================================

import { emitir } from '../core/eventos.js';

const BARRA = '.bottom-bar [data-rota]';

export function irParaRota(rotaId) {
  const secao = document.getElementById(rotaId);
  if (!secao?.classList.contains('rota')) return;

  document.querySelectorAll('.rota').forEach(r => r.classList.toggle('active', r === secao));
  document.querySelectorAll(BARRA).forEach(b => {
    const ativo = b.dataset.rota === rotaId;
    b.classList.toggle('active', ativo);
    b.setAttribute('aria-current', ativo ? 'page' : 'false');
  });

  emitir('rota:mudou', { rota: rotaId });
}

export function iniciarRotas() {
  document.addEventListener('click', e => {
    const botao = e.target.closest(BARRA);
    if (botao) irParaRota(botao.dataset.rota);
  });
}
