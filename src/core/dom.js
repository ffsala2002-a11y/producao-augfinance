// ============================================================
// DOM — atalhos + proteção contra XSS.
//
// REGRA DO PROJETO: dado que veio de fora (banco, arquivo, URL,
// digitação) NUNCA entra em innerHTML "cru". Use:
//   - textContent / atributos         (sempre que possível)
//   - html`...${valor}...`            (escapa tudo automaticamente)
//   - esc(valor)                      (escape manual)
// ============================================================

export const $ = (seletor, raiz = document) => raiz.querySelector(seletor);
export const $$ = (seletor, raiz = document) => [...raiz.querySelectorAll(seletor)];

const MAPA = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;', '`': '&#96;' };

export function esc(valor) {
  return String(valor ?? '').replace(/[&<>"'`]/g, c => MAPA[c]);
}

// Trecho de HTML já confiável (resultado de html`` ou HTML escrito por nós).
class HtmlSeguro {
  constructor(texto) { this.texto = texto; }
  toString() { return this.texto; }
}

// Marca um texto como confiável. Só use com HTML escrito no próprio código.
export const bruto = texto => new HtmlSeguro(String(texto));

function emHtml(v) {
  if (v instanceof HtmlSeguro) return v.texto;
  if (Array.isArray(v)) return v.map(emHtml).join('');
  if (v === false || v == null) return '';
  return esc(v);
}

// Template tag: html`<b>${nomeDoUsuario}</b>` — o valor é escapado.
export function html(partes, ...valores) {
  let saida = partes[0];
  valores.forEach((v, i) => { saida += emHtml(v) + partes[i + 1]; });
  return new HtmlSeguro(saida);
}

// Atribui um html`` a um elemento.
export function renderizar(elemento, conteudo) {
  if (!elemento) return;
  elemento.innerHTML = conteudo instanceof HtmlSeguro ? conteudo.texto : esc(conteudo);
}

// Só aceita links https (bloqueia javascript:, data:, http:).
export function urlHttps(url) {
  try {
    const u = new URL(String(url ?? ''));
    return u.protocol === 'https:' ? u.href : '';
  } catch {
    return '';
  }
}

// Cria elemento com atributos/texto, sem passar por innerHTML.
export function criar(tag, atributos = {}, ...filhos) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(atributos)) {
    if (v == null || v === false) continue;
    if (k === 'class') el.className = v;
    else if (k === 'texto') el.textContent = v;
    else if (k.startsWith('data-') || k.startsWith('aria-') || k === 'role') el.setAttribute(k, v);
    else if (k in el) el[k] = v;
    else el.setAttribute(k, v);
  }
  for (const f of filhos.flat()) {
    if (f == null || f === false) continue;
    el.append(f instanceof Node ? f : document.createTextNode(String(f)));
  }
  return el;
}

// Delegação de eventos: um único listener para vários elementos dinâmicos.
export function aoClicar(raiz, seletor, fn) {
  raiz.addEventListener('click', e => {
    const alvo = e.target.closest(seletor);
    if (alvo && raiz.contains(alvo)) fn(alvo, e);
  });
}

export function esperar(ms) {
  return new Promise(r => setTimeout(r, ms));
}

export function debounce(fn, ms = 200) {
  let t;
  return (...args) => {
    clearTimeout(t);
    t = setTimeout(() => fn(...args), ms);
  };
}
