// ============================================================
// CONEXÃO — tela de abertura (splash) e aviso online/offline.
//
// A abertura some quando a base REALMENTE carregou (evento
// "base:carregada"), respeitando:
//   • mínimo de MINIMO_MS  → não pisca rápido demais
//   • máximo de LIMITE_MS  → nunca prende o app se algo atrasar
// Sem internet, a tela fica visível com o aviso (como antes).
// ============================================================

import mostrarAlerta from './alerta.js';
import { ouvir } from '../core/eventos.js';

const MINIMO_MS = 900;
const LIMITE_MS = 8000;

export function iniciarConexao() {
  const fundo = document.getElementById('fundo-spiner');
  const status = document.getElementById('splashStatus');
  if (!fundo) return;

  const inicio = performance.now();
  let basePronta = false;
  let fechado = false;
  let limite;

  const texto = t => { if (status) status.textContent = t; };

  const fechar = () => {
    if (fechado) return;
    fechado = true;
    clearTimeout(limite);
    fundo.classList.add('pronta');
    texto('Tudo pronto!');
    const falta = Math.max(0, MINIMO_MS - (performance.now() - inicio));
    setTimeout(() => fundo.classList.add('active'), falta + 350);
  };

  const mostrarOffline = () => {
    fundo.classList.add('offline');
    fundo.classList.remove('active', 'pronta');
    fechado = false;
    texto('Sem conexão com a internet');
  };

  const voltouOnline = () => {
    fundo.classList.remove('offline');
    texto('Carregando sua base...');
    clearTimeout(limite);
    if (basePronta) setTimeout(fechar, 600);
    else limite = setTimeout(fechar, LIMITE_MS);
  };

  // base carregada (da nuvem ou do cache) → libera o app
  ouvir('base:carregada', () => {
    basePronta = true;
    if (navigator.onLine) fechar();
  });

  if (navigator.onLine) limite = setTimeout(fechar, LIMITE_MS);
  else mostrarOffline();

  window.addEventListener('offline', () => {
    mostrarOffline();
    mostrarAlerta('Sem conexão com internet', 'erro', 4000);
  });

  window.addEventListener('online', () => {
    mostrarAlerta('Internet reconectada', 'sucesso', 2000);
    voltouOnline();
  });
}
