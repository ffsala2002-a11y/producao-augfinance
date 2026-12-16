// ============================================================
// ALERTA — popup estilo notificação de celular.
// Aparece no topo, fecha ao tocar, no X ou arrastando para cima.
// Uso: import mostrarAlerta from '../ui/alerta.js'
//      mostrarAlerta('Salvo!', 'sucesso')   // 'sucesso' | 'erro' | 'info'
// ============================================================

const TIPOS = {
  sucesso: { titulo: 'Sucesso', icone: 'fa-check', vibrar: [40] },
  erro:    { titulo: 'Erro',    icone: 'fa-xmark', vibrar: [60, 40, 60] },
  info:    { titulo: 'Aviso',   icone: 'fa-info',  vibrar: [30] },
};

let temporizador;

// O ícone do popup já cumpre o papel de emoji no começo da mensagem.
function limparMensagem(msg) {
  return String(msg ?? '')
    .replace(/^[\p{Extended_Pictographic}\p{Emoji_Presentation}️‍\s]+/u, '')
    .trim();
}

export function esconderAlerta() {
  clearTimeout(temporizador);
  document.getElementById('alerta')?.classList.remove('show');
}

function criarAlerta() {
  const el = document.createElement('div');
  el.id = 'alerta';
  el.className = 'alerta';
  el.setAttribute('role', 'alert');
  el.innerHTML = `
    <div class="alerta-icone"><i class="fa-solid"></i></div>
    <div class="alerta-corpo">
      <strong class="alerta-titulo"></strong>
      <span class="alerta-msg"></span>
    </div>
    <button type="button" class="alerta-fechar" aria-label="Fechar">
      <i class="fa-solid fa-xmark"></i>
    </button>
    <span class="alerta-barra"></span>`;
  document.body.appendChild(el);

  el.addEventListener('click', esconderAlerta);

  let y0 = null;
  el.addEventListener('touchstart', e => {
    y0 = e.touches[0].clientY;
    el.style.transition = 'none';
  }, { passive: true });
  el.addEventListener('touchmove', e => {
    if (y0 === null) return;
    el.style.transform = `translate(-50%, ${Math.min(0, e.touches[0].clientY - y0)}px)`;
  }, { passive: true });
  el.addEventListener('touchend', e => {
    if (y0 === null) return;
    const dy = e.changedTouches[0].clientY - y0;
    y0 = null;
    el.style.transition = '';
    el.style.transform = '';
    if (dy < -30) esconderAlerta();
  });

  return el;
}

export function mostrarAlerta(mensagem, tipo = 'erro', tempo = 3000) {
  const el = document.getElementById('alerta') || criarAlerta();
  const cfg = TIPOS[tipo] || TIPOS.info;

  el.classList.remove('alerta--sucesso', 'alerta--erro', 'alerta--info');
  el.classList.add(`alerta--${TIPOS[tipo] ? tipo : 'info'}`);

  el.querySelector('.alerta-icone i').className = `fa-solid ${cfg.icone}`;
  el.querySelector('.alerta-titulo').textContent = cfg.titulo;
  el.querySelector('.alerta-msg').textContent = limparMensagem(mensagem);

  const barra = el.querySelector('.alerta-barra');
  barra.style.animation = 'none';
  void barra.offsetWidth;                 // reinicia a animação
  barra.style.animation = '';
  barra.style.setProperty('--alerta-tempo', `${tempo}ms`);

  el.classList.add('show');
  navigator.vibrate?.(cfg.vibrar);

  clearTimeout(temporizador);
  temporizador = setTimeout(esconderAlerta, tempo);
}

export default mostrarAlerta;
