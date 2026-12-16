// ============================================================
// CONFIRMAR — janela de confirmação (substitui o confirm() do
// navegador). Para ações perigosas dá para exigir que a pessoa
// digite uma palavra (ex.: a sigla da loja).
//
//   if (await confirmar({ titulo, texto, botao, exigir: 'TST' })) { ... }
// ============================================================

import { criar } from '../core/dom.js';

export function confirmar({ titulo = 'Confirmar', texto = '', botao = 'Confirmar', perigo = true, exigir = '' } = {}) {
  return new Promise(resolver => {
    const campo = exigir
      ? criar('input', { type: 'text', class: 'confirmar__campo', placeholder: `Digite ${exigir} para confirmar`, autocomplete: 'off', autocapitalize: 'characters' })
      : null;

    const ok = criar('button', { type: 'button', class: `botao ${perigo ? 'botao--primario' : 'botao--escuro'}`, texto: botao });
    const cancelar = criar('button', { type: 'button', class: 'botao botao--contorno', texto: 'Cancelar' });

    const caixa = criar('div', { class: 'confirmar__caixa', role: 'alertdialog', 'aria-modal': 'true' },
      criar('div', { class: `confirmar__icone ${perigo ? 'perigo' : ''}` }, criar('i', { class: 'fa-solid fa-triangle-exclamation' })),
      criar('h2', { class: 'confirmar__titulo', texto: titulo }),
      criar('p', { class: 'confirmar__texto', texto }),
      campo,
      criar('div', { class: 'confirmar__acoes' }, cancelar, ok));

    const fundo = criar('div', { class: 'confirmar' }, caixa);

    const fechar = valor => {
      fundo.classList.remove('mostrar');
      setTimeout(() => fundo.remove(), 200);
      document.removeEventListener('keydown', teclas);
      resolver(valor);
    };
    const teclas = e => { if (e.key === 'Escape') fechar(false); };

    if (campo) {
      ok.disabled = true;
      campo.addEventListener('input', () => {
        ok.disabled = campo.value.trim().toUpperCase() !== String(exigir).toUpperCase();
      });
    }

    ok.addEventListener('click', () => fechar(true));
    cancelar.addEventListener('click', () => fechar(false));
    fundo.addEventListener('click', e => { if (e.target === fundo) fechar(false); });
    document.addEventListener('keydown', teclas);

    document.body.appendChild(fundo);
    requestAnimationFrame(() => { fundo.classList.add('mostrar'); (campo ?? cancelar).focus(); });
  });
}
