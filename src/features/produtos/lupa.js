// Animação da lupa quando o campo de busca ganha foco.
export function iniciarLupa() {
  const campo = document.querySelector('.campo-input');
  const lupa = document.querySelector('.img-lupa');
  if (!campo || !lupa) return;
  campo.addEventListener('focus', () => lupa.classList.add('active'));
  campo.addEventListener('blur', () => lupa.classList.remove('active'));
}
