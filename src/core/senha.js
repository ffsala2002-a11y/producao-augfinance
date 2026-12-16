// Gerador de senha forte (aleatoriedade do navegador, sem caracteres confusos como 0/O, 1/l).
const SIMBOLOS = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789';

export function gerarSenha(tamanho = 12) {
  const bytes = new Uint32Array(tamanho);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, b => SIMBOLOS[b % SIMBOLOS.length]).join('');
}

export const SENHA_MIN = 8;
