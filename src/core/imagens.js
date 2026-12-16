// ============================================================
// IMAGENS — fotos dos produtos (repositório público no GitHub).
// O JSON com todas as fotos é baixado UMA vez e reaproveitado.
// ============================================================

import { CONFIG } from './config.js';
import { ler, gravar, CHAVES } from './storage.js';
import { urlHttps } from './dom.js';

const ATUALIZAR_A_CADA_MS = 5 * 60 * 1000;

let emAndamento = null;
let ultimaBusca = 0;

// Baixa o JSON de imagens (no máximo 1 download por vez / a cada 5 min).
export async function iniciarBancoImagens({ forcar = false } = {}) {
  const recente = Date.now() - ultimaBusca < ATUALIZAR_A_CADA_MS;
  if (!forcar && recente) return ler(CHAVES.imagens, {});
  if (emAndamento) return emAndamento;

  emAndamento = (async () => {
    try {
      const res = await fetch(CONFIG.IMAGENS_JSON);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const banco = await res.json();
      gravar(CHAVES.imagens, banco);
      ultimaBusca = Date.now();
      return banco;
    } catch {
      return ler(CHAVES.imagens, {});
    } finally {
      emAndamento = null;
    }
  })();

  return emAndamento;
}

function fotosValidas(lista) {
  return (Array.isArray(lista) ? lista : [])
    .map(urlHttps)           // só https: bloqueia javascript:, data:, http:
    .filter(Boolean);
}

// Fotos de um NCE. Se não houver nenhuma, devolve [IMAGEM_VAZIA].
export async function pegarImagens(nce) {
  const chave = String(nce ?? '');
  let banco = ler(CHAVES.imagens, {}) || {};

  if (!banco[chave]) banco = await iniciarBancoImagens();

  const fotos = fotosValidas(banco[chave]).slice(0, CONFIG.IMAGENS_POR_PRODUTO);
  return fotos.length ? fotos : [CONFIG.IMAGEM_VAZIA];
}

// Só as fotos reais (sem a imagem "sem foto")
export async function pegarImagensReais(nce) {
  const fotos = await pegarImagens(nce);
  return fotos.filter(f => f !== CONFIG.IMAGEM_VAZIA);
}
