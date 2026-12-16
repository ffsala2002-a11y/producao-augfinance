// ============================================================
// SESSÃO do vendedor.
// Guarda só o necessário: quem é, qual loja e o par
// (tokenId + sessionKey) que o banco confere a cada chamada.
// A senha da loja NUNCA é guardada.
// ============================================================

import { ler, gravar, remover, CHAVES } from './storage.js';
import { irPara } from './config.js';

export function obter() {
  const u = ler(CHAVES.usuario, null);
  if (!u || typeof u !== 'object') return null;
  if (typeof u.tokenId !== 'string' || typeof u.sessionKey !== 'string') return null;
  return {
    nome: String(u.nome ?? ''),
    sigla: String(u.sigla ?? ''),
    nomeLoja: String(u.nomeLoja ?? ''),
    tokenId: u.tokenId,
    sessionKey: u.sessionKey,
  };
}

export function salvar({ nome, sigla, nomeLoja, tokenId, sessionKey }) {
  return gravar(CHAVES.usuario, { nome, sigla, nomeLoja, tokenId, sessionKey });
}

// Argumentos que toda função RPC do vendedor recebe.
export function credenciais() {
  const s = obter();
  return s ? { p_token_id: s.tokenId, p_session_key: s.sessionKey } : null;
}

// Apaga a sessão E os dados da loja deste aparelho (outro vendedor
// pode usar o mesmo celular). Imagens (públicas) ficam.
export function limparDadosLocais() {
  remover(CHAVES.usuario, CHAVES.carrinho, CHAVES.produtos, CHAVES.garantias, CHAVES.baseVista);
}

// Para páginas protegidas: sem sessão local → vai para o login.
export function exigir() {
  const s = obter();
  if (!s) {
    limparDadosLocais();
    irPara('login');
    return null;
  }
  return s;
}