// ============================================================
// AVISO DE VENCIMENTO
// O heartbeat informa quantos dias faltam para o acesso (token)
// vencer. Faltando 3 dias ou menos:
//  • popup 1x por dia (não incomoda a cada 30 s)
//  • chip fixo no menu lateral ("Acesso até 25/11 · 2 dias")
// Acima disso, o menu só mostra a data de validade.
// ============================================================

import { ler, gravar, CHAVES } from '../../core/storage.js';
import { ouvir } from '../../core/eventos.js';
import { $, criar } from '../../core/dom.js';

const AVISAR_A_PARTIR_DE = 3;   // dias

const textoDias = d =>
  d <= 0 ? 'vence hoje' : d === 1 ? 'vence amanhã' : `vence em ${d} dias`;

// "2026-11-25T02:59:59+00" → data em Brasília, sem depender do fuso do aparelho
function dataValidade(valor) {
  const d = new Date(valor);
  return Number.isNaN(d.getTime()) ? '—'
    : d.toLocaleDateString('pt-BR', { timeZone: 'America/Sao_Paulo' });
}

function atualizarMenu(dias, validade) {
  const el = $('#acessoAte');
  if (!el) return;
  el.hidden = false;
  el.textContent = '';
  el.append(
    criar('i', { class: 'fa-regular fa-calendar-check' }),
    ` Acesso até ${dataValidade(validade)}`);
  el.classList.toggle('acesso-ate--alerta', dias <= AVISAR_A_PARTIR_DE);
}

let aberto = false;

function mostrarPopup(dias, validade) {
  if (aberto) return;
  aberto = true;

  const ok = criar('button', { type: 'button', class: 'popup-base__botao', texto: 'Entendi' });
  const caixa = criar('div', { class: 'popup-base__caixa', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Acesso perto de vencer' },
    criar('div', { class: 'popup-base__topo' },
      criar('div', { class: 'popup-base__selo' }, criar('i', { class: 'fa-solid fa-hourglass-half' }))),
    criar('div', { class: 'popup-base__corpo' },
      criar('h2', { class: 'popup-base__titulo', texto: dias <= 0 ? 'Seu acesso vence hoje' : 'Seu acesso está acabando' }),
      criar('p', { class: 'popup-base__texto', texto: `Seu acesso ${textoDias(dias)} (até ${dataValidade(validade)}). Procure o responsável para renovar e não ficar sem o app.` }),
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

function aoReceberDadosLoja({ data_expiracao: validade, dias_restantes: dias }) {
  if (!validade || !Number.isFinite(dias)) return;   // servidor sem a atualização 04: não faz nada

  atualizarMenu(dias, validade);
  if (dias > AVISAR_A_PARTIR_DE) return;

  // 1x por dia (a data é a de Brasília: "AAAA-MM-DD")
  const hoje = new Date().toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' });
  if (ler(CHAVES.vencimentoVisto, null) === hoje) return;
  gravar(CHAVES.vencimentoVisto, hoje);
  mostrarPopup(dias, validade);
}

export function iniciarAvisoVencimento() {
  ouvir('loja:dados', aoReceberDadosLoja);
}
