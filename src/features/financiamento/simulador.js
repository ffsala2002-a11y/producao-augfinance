// ============================================================
// SIMULADOR — lê os campos da tela do Crediário (entrada, juros,
// opções). É o único lugar que conhece esses ids.
// ============================================================

import { entradaNumero } from '../../core/format.js';
import { CREDIARIO } from './calculo.js';

export function lerSimulador() {
  const campo = id => document.getElementById(id);
  const taxa = Number(campo('taxa')?.value);

  return {
    entrada: entradaNumero(campo('entrada')?.value),
    taxa: Number.isFinite(taxa) && taxa >= 0 ? taxa : CREDIARIO.TAXA_PADRAO,
    semJuros3x: !!campo('semJuros3x')?.checked,
    max: campo('parc18x')?.checked ? CREDIARIO.PARCELAS_MAX_ESTENDIDO : CREDIARIO.PARCELAS_MAX,
  };
}
