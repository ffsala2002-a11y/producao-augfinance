// ============================================================
// BASE LOCAL — importação dos .txt direto no aparelho (botões ainda desativados).
// ============================================================

import { gravar, remover, CHAVES } from '../../core/storage.js';
import { parseProdutos, parseGarantias, lerArquivoTexto } from '../../core/parser.js';

// Lê, converte e guarda. Devolve quantos produtos foram salvos.
export async function carregarBaseLocal(arquivoProdutos, arquivoGarantias) {
  const [txtP, txtG] = await Promise.all([
    lerArquivoTexto(arquivoProdutos),
    lerArquivoTexto(arquivoGarantias),
  ]);

  const produtos = parseProdutos(txtP);
  const garantias = parseGarantias(txtG);

  // Só grava se as DUAS gravações couberem (não deixa base pela metade)
  if (!gravar(CHAVES.produtos, produtos) || !gravar(CHAVES.garantias, garantias)) {
    throw new Error('Sem espaço para guardar a base neste aparelho.');
  }
  return produtos.length;
}

export function limparBaseLocal() {
  remover(CHAVES.produtos, CHAVES.garantias);
}