// ============================================================
// ESTADO VAZIO ("carrinho vazio") — mesmo visual na Home,
// no Crediário e no Cartão.
// ============================================================


import { html } from '../core/dom.js';
import { irParaRota } from './rotas.js';


// Devolve html`` seguro (use com renderizar()).
export function estadoVazio({
  titulo = 'Carrinho vazio',
  texto = 'Adicione produtos ao carrinho para continuar.',
  botao = 'Adicionar produtos',
} = {}) {
  return html`
    <div class="estado-vazio" role="status">
      <div class="ev-icone">
        <i class="fa-solid fa-cart-shopping"></i>
        <span class="ev-badge">0</span>
      </div>


      <h3 class="ev-titulo">${titulo}</h3>
      <p class="ev-texto">${texto}</p>


      ${botao && html`
        <button type="button" class="ev-btn" data-ir-produtos>
          <i class="fa-solid fa-magnifying-glass"></i>
          ${botao}
        </button>
      `}
    </div>`;
}


// Botão do estado vazio: abre Produtos e tenta focar a busca
// após a atualização da interface.
export function iniciarEstadoVazio() {
  document.addEventListener('click', e => {
    const botao = e.target.closest('[data-ir-produtos]');


    if (!botao) return;


    irParaRota('home');


    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        const campo = document.getElementById('busca');


        if (campo && !campo.disabled) {
          campo.focus({ preventScroll: true });
        }
      });
    });
  });
}