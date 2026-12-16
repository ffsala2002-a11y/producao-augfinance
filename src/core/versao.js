// ============================================================
// VERSÃO DO APP (Cordova) — bloqueia versões antigas.
//
// ÚNICO lugar onde se muda a versão do app: APP_VERSION abaixo.
// A versão EXIGIDA fica no banco (tabela app_versoes, linha 'finance').
// Só vale dentro do app instalado; o site (Vercel) já é sempre o mais novo.
// ============================================================

import { api } from './api.js';
import { CONFIG } from './config.js';

// Identifica este app na tabela app_versoes (cada app tem a sua linha). NÃO mude.
export const APP_ID = 'finance';

export const APP_VERSION = '1.0.2';

const CACHE = `aug-versao-config-${APP_ID}`;
const TEMPO_MS = 6000;

// "1.2.10" x "1.2.9", número por número: -1, 0 ou 1
export function compararVersoes(a, b) {
  const pa = String(a || '0').split('.').map(n => parseInt(n, 10) || 0);
  const pb = String(b || '0').split('.').map(n => parseInt(n, 10) || 0);
  for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
    const d = (pa[i] || 0) - (pb[i] || 0);
    if (d) return d > 0 ? 1 : -1;
  }
  return 0;
}

const lerCache = () => { try { return JSON.parse(localStorage.getItem(CACHE) || 'null'); } catch { return null; } };
const gravarCache = v => { try { localStorage.setItem(CACHE, JSON.stringify(v)); } catch { /* sem storage */ } };

function mostrarBloqueio(cfg, aoVerificar) {
  document.getElementById('bloqueioVersao')?.remove();

  const numero = String(cfg.whatsapp || CONFIG.WHATSAPP_SUPORTE).replace(/\D/g, '');
  const texto = cfg.mensagem
    || `Olá! Preciso do app AUG Finance atualizado. Minha versão é a ${APP_VERSION} e a exigida é a ${cfg.versao_minima}. Pode me enviar o app novo?`;

  const raiz = document.createElement('div');
  raiz.id = 'bloqueioVersao';
  raiz.className = 'bloqueio-versao';
  raiz.setAttribute('role', 'alert');

  const caixa = document.createElement('div');
  caixa.className = 'bloqueio-versao__caixa';

  const titulo = document.createElement('h1');
  titulo.textContent = 'Atualização obrigatória';

  const msg = document.createElement('p');
  msg.textContent = 'Esta versão do app não pode mais ser usada. Peça a versão nova para continuar.';

  const lista = document.createElement('dl');
  for (const [rotulo, valor] of [['Sua versão', APP_VERSION], ['Versão exigida', cfg.versao_minima]]) {
    const linha = document.createElement('div');
    const dt = document.createElement('dt'); dt.textContent = rotulo;
    const dd = document.createElement('dd'); dd.textContent = valor;
    linha.append(dt, dd);
    lista.append(linha);
  }

  const whats = document.createElement('a');
  whats.className = 'bloqueio-versao__botao';
  whats.href = `https://wa.me/${numero}?text=${encodeURIComponent(texto)}`;
  whats.rel = 'noopener';
  whats.innerHTML = '<i class="fa-brands fa-whatsapp"></i> Pedir app novo no WhatsApp';

  const de_novo = document.createElement('button');
  de_novo.type = 'button';
  de_novo.className = 'bloqueio-versao__link';
  de_novo.textContent = 'Já atualizei, verificar de novo';
  de_novo.addEventListener('click', aoVerificar);

  caixa.append(titulo, msg, lista, whats, de_novo);
  raiz.append(caixa);
  document.body.append(raiz);
}

export async function iniciarBloqueioVersao() {
  if (!window.cordova) return;           // só o app instalado precisa atualizar

  const aplicar = cfg => {
    const exigida = cfg?.versao_minima;
    if (exigida && compararVersoes(APP_VERSION, exigida) < 0) mostrarBloqueio(cfg, verificar);
    else document.getElementById('bloqueioVersao')?.remove();
  };

  async function verificar() {
    try {
      const limite = new Promise((_, rej) => setTimeout(() => rej(new Error('tempo')), TEMPO_MS));
      const cfg = await Promise.race([api.versaoApp(APP_ID), limite]);
      if (cfg?.versao_minima) { gravarCache(cfg); aplicar(cfg); }
    } catch { /* sem rede: vale a última exigência conhecida */ }
  }

  const antiga = lerCache();
  if (antiga) aplicar(antiga);
  verificar();
  document.addEventListener('resume', verificar);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') verificar();
  });
}
