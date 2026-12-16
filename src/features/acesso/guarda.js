// ============================================================
// GUARDA — mantém o vendedor autenticado.
//  • sem sessão local → login
//  • a cada 30 s chama o banco: token desativado / expirado /
//    usado em outro aparelho / loja removida → encerra
//  • falha de rede NÃO derruba a sessão (modo offline)
// ============================================================

import { api } from '../../core/api.js';
import { CONFIG, irPara } from '../../core/config.js';
import * as sessao from '../../core/sessao.js';
import { emitir } from '../../core/eventos.js';
import mostrarAlerta from '../../ui/alerta.js';

const MOTIVOS = {
  loja_removida: 'Sua loja foi removida. Você será desconectado.',
  sessao_invalida:
    'Sessão encerrada: token desativado, expirado ou em uso em outro dispositivo.',
};

let encerrando = false;

export async function sair({ avisarServidor = true } = {}) {
  if (avisarServidor) {
    try { await api.logout(); } catch { /* sem rede: o servidor expira sozinho */ }
  }
  sessao.limparDadosLocais();
  irPara('login');
}

async function encerrar(motivo) {
  if (encerrando) return;
  encerrando = true;
  mostrarAlerta(MOTIVOS[motivo] ?? MOTIVOS.sessao_invalida, 'erro', 3500);
  emitir('sessao:encerrada', { motivo });
  setTimeout(() => sair({ avisarServidor: false }), 3500);
}

export async function verificar() {
  if (encerrando) return null;
  try {
    const r = await api.heartbeat();
    if (!r?.ok) {
      await encerrar(r?.motivo);
      return null;
    }
    emitir('loja:dados', r);
    return r;
  } catch (erro) {
    if (erro.sessaoInvalida) await encerrar('sessao_invalida');
    return null;                       // rede/timeout: tenta de novo no próximo ciclo
  }
}

// Retorna a sessão local, ou null (e já redireciona) se não houver.
export function iniciarGuarda() {
  const s = sessao.exigir();
  if (!s) return null;

  verificar();
  setInterval(verificar, CONFIG.HEARTBEAT_MS);

  // volta do segundo plano: confere na hora
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') verificar();
  });

  return s;
}
