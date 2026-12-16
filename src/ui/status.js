// ============================================================
// STATUS — mensagem colorida abaixo de um formulário.
//   <p class="status" id="statusX"></p>
//   mostrarStatus('statusX', 'Salvo!', 'sucesso')   // 'sucesso' | 'erro' | 'info'
// ============================================================

const timers = new Map();

export function mostrarStatus(alvo, mensagem, tipo = 'info', ms = 6000) {
  const el = typeof alvo === 'string' ? document.getElementById(alvo) : alvo;
  if (!el) return;

  el.textContent = mensagem;           // textContent: nunca interpreta HTML
  el.dataset.tipo = tipo;
  el.classList.add('mostrar');

  clearTimeout(timers.get(el));
  if (ms > 0) timers.set(el, setTimeout(() => el.classList.remove('mostrar'), ms));
}

export function limparStatus(alvo) {
  const el = typeof alvo === 'string' ? document.getElementById(alvo) : alvo;
  el?.classList.remove('mostrar');
}

// Deixa um botão em "processando" enquanto a promessa não termina.
export async function comCarregando(botao, promessaFn) {
  botao.disabled = true;
  botao.classList.add('carregando');
  try {
    return await promessaFn();
  } finally {
    botao.disabled = false;
    botao.classList.remove('carregando');
  }
}
