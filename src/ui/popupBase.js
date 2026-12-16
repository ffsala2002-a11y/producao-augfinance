// ============================================================
// POPUP "BASE ATUALIZADA" — aviso bonito quando a loja recebe
// uma importação nova.
//
//   mostrarPopupBase({ data, produtos, garantias, difProdutos, difGarantias })
//   (dif* = diferença para a base anterior; null = desconhecida)
// ============================================================

import { criar } from '../core/dom.js';
import { dataHoraBR } from '../core/format.js';

let aberto = false;

function contar(el, ate) {
    const total = Number(ate) || 0;
    const inicio = performance.now();
    const dur = 900;
    const passo = agora => {
        const t = Math.min(1, (agora - inicio) / dur);
        el.textContent = Math.round(total * (1 - Math.pow(1 - t, 3))).toLocaleString('pt-BR');
        if (t < 1) requestAnimationFrame(passo);
    };
    requestAnimationFrame(passo);
}

function chipDif(dif) {
    if (dif === null || dif === undefined) return null;
    if (dif === 0) return criar('span', { class: 'popup-base__dif igual', texto: 'sem mudança' });
    const sobe = dif > 0;
    return criar('span', {
        class: `popup-base__dif ${sobe ? 'sobe' : 'desce'}`,
        texto: `${sobe ? '+' : '−'}${Math.abs(dif).toLocaleString('pt-BR')}`,
    });
}

function cartao(icone, rotulo, valor, dif) {
    const num = criar('strong', { class: 'popup-base__num', texto: '0' });
    contar(num, valor);
    return criar('div', { class: 'popup-base__stat' },
        criar('i', { class: `fa-solid ${icone}` }),
        num,
        criar('span', { class: 'popup-base__rotulo', texto: rotulo }),
        chipDif(dif));
}

export function mostrarPopupBase({ data, produtos = 0, garantias = 0, difProdutos = null, difGarantias = null } = {}) {
    if (aberto) return;
    aberto = true;

    const ok = criar('button', { type: 'button', class: 'popup-base__botao', texto: 'Entendi' });

    const caixa = criar('div', { class: 'popup-base__caixa', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Base atualizada' },
        criar('div', { class: 'popup-base__topo' },
            criar('div', { class: 'popup-base__selo' },
                criar('i', { class: 'fa-solid fa-cloud-arrow-down' }))),
        criar('div', { class: 'popup-base__corpo' },
            criar('h2', { class: 'popup-base__titulo', texto: 'Base atualizada!' }),
            criar('p', { class: 'popup-base__texto', texto: 'Sua loja recebeu novos dados. Preços e saldos já estão em dia.' }),
            criar('div', { class: 'popup-base__stats' },
                cartao('fa-box', 'Produtos', produtos, difProdutos),
                cartao('fa-shield-halved', 'Garantias', garantias, difGarantias)),
            data ? criar('p', { class: 'popup-base__data' },
                criar('i', { class: 'fa-regular fa-clock' }), ` Atualizada em ${dataHoraBR(data)}`) : null,
            ok));

    const fundo = criar('div', { class: 'popup-base' }, caixa);

    const fechar = () => {
        fundo.classList.remove('mostrar');
        document.removeEventListener('keydown', teclas);
        setTimeout(() => { fundo.remove(); aberto = false; }, 250);
    };
    const teclas = e => { if (e.key === 'Escape' || e.key === 'Enter') fechar(); };

    ok.addEventListener('click', fechar);
    fundo.addEventListener('click', e => { if (e.target === fundo) fechar(); });
    document.addEventListener('keydown', teclas);

    document.body.appendChild(fundo);
    requestAnimationFrame(() => { fundo.classList.add('mostrar'); ok.focus({ preventScroll: true }); });
    try { navigator.vibrate?.([30, 50, 30]); } catch { /* sem vibração */ }
}