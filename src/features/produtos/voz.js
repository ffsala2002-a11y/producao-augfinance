// ============================================================
// BUSCA POR VOZ — botão de microfone no campo de busca.
// Usa o reconhecimento de fala do navegador (pt-BR) e joga o
// texto no campo; a busca normal faz o resto (aparece enquanto
// a pessoa fala). Sem suporte no navegador → o botão some.
// ============================================================

import { $ } from '../../core/dom.js';
import mostrarAlerta from '../../ui/alerta.js';

const Reconhecimento = window.SpeechRecognition || window.webkitSpeechRecognition;

const ERROS = {
  'not-allowed': 'Permissão do microfone negada. Libere nos ajustes do navegador.',
  'service-not-allowed': 'Este navegador não liberou o reconhecimento de voz.',
  'audio-capture': 'Nenhum microfone encontrado.',
  'network': 'Sem internet para reconhecer a voz.',
};

// "um dois três" já vem em números na maioria dos aparelhos; aqui só
// junta dígitos soltos ("1 2 3 4 5 6" → "123456") e tira o ponto final.
function limpar(texto) {
  let t = String(texto ?? '').trim().replace(/[.,!?]+$/, '');
  if (/^[\d\s]+$/.test(t)) t = t.replace(/\s+/g, '');
  return t;
}

export function iniciarVoz() {
  const botao = $('#btn-voz');
  const campo = $('#busca');
  if (!botao || !campo) return;
  if (!Reconhecimento) { botao.hidden = true; return; }   // sem suporte: não mostra
  botao.hidden = false;

  let rec = null;
  let ouvindo = false;

  const marcar = ligado => {
    ouvindo = ligado;
    botao.classList.toggle('ouvindo', ligado);
    botao.setAttribute('aria-pressed', String(ligado));
  };

  function parar() {
    try { rec?.stop(); } catch { /* já parado */ }
  }

  function comecar() {
    rec = new Reconhecimento();
    rec.lang = 'pt-BR';
    rec.interimResults = true;      // mostra o texto enquanto fala
    rec.continuous = false;         // para sozinho quando a pessoa termina
    rec.maxAlternatives = 1;

    rec.onstart = () => {
      marcar(true);
      try { navigator.vibrate?.(30); } catch { /* sem vibração */ }
    };

    rec.onresult = e => {
      let texto = '';
      for (let i = 0; i < e.results.length; i++) texto += e.results[i][0].transcript;
      campo.value = limpar(texto);
      campo.dispatchEvent(new Event('input', { bubbles: true }));   // dispara a busca
    };

    rec.onerror = e => {
      if (e.error === 'no-speech') mostrarAlerta('Não ouvi nada. Tente de novo.', 'info');
      else if (e.error !== 'aborted') mostrarAlerta(ERROS[e.error] ?? 'Erro no reconhecimento de voz.', 'erro');
    };

    rec.onend = () => { marcar(false); rec = null; };

    campo.focus({ preventScroll: true });
    try { rec.start(); }
    catch { marcar(false); }
  }

  // pointerdown/click: o iOS só libera o microfone dentro de um toque
  botao.addEventListener('click', e => {
    e.preventDefault();
    e.stopPropagation();          // não fecha a lista de sugestões (clique fora)
    ouvindo ? parar() : comecar();
  });
}
