// ============================================================
// CATÁLOGO — produtos e garantias da loja.
// Sempre atualiza pela nuvem (funções RPC, precisam de sessão válida).
// Mantém uma cópia em memória + cache no aparelho (usado se estiver offline).
// ============================================================

import { api } from '../../core/api.js';
import { ler, gravar, CHAVES } from '../../core/storage.js';
import { emitir } from '../../core/eventos.js';

let produtos = [];

// Produtos já carregados (memória)
export const listaProdutos = () => produtos;

// Garantias salvas no aparelho: [{ nce, g1, g2 }]
export const garantiasSalvas = () => {
  const g = ler(CHAVES.garantias, []);
  return Array.isArray(g) ? g : [];
};

// item emprestado de outra loja traz a própria garantia (item = linha do carrinho)
export function acharGarantia(nce, item = null) {
  if (item?.emprestimo) return { nce: String(nce), g1: item.emprestimo.g1, g2: item.emprestimo.g2 };
  return garantiasSalvas().find(g => String(g.nce) === String(nce)) ?? null;
}

// Garante tipos corretos, venha de onde vier (banco, arquivo, cache).
function normalizarProduto(p) {
  return {
    descricao: String(p?.descricao ?? ''),
    nce: String(p?.nce ?? ''),
    grupo: String(p?.grupo ?? ''),
    cor: String(p?.cor ?? ''),
    saldo: Number(p?.saldo) || 0,
    preco: Math.max(0, Number(p?.preco) || 0),
  };
}

function normalizarGarantia(g) {
  return {
    nce: String(g?.nce ?? ''),
    g1: Math.max(0, Number(g?.g1) || 0),
    g2: Math.max(0, Number(g?.g2) || 0),
  };
}

// Carrega a base da nuvem. Em erro de rede, usa o cache do aparelho.
export async function carregarCatalogo() {
  let listaP;
  let listaG;

  try {
    [listaP, listaG] = await Promise.all([api.produtos(), api.garantias()]);
    gravar(CHAVES.produtos, listaP);
    gravar(CHAVES.garantias, listaG);
  } catch (erro) {
    if (erro.sessaoInvalida) throw erro;          // quem chamou decide (logout)
    listaP = ler(CHAVES.produtos, []);              // offline: usa o que já tinha
    listaG = garantiasSalvas();
  }

  produtos = (Array.isArray(listaP) ? listaP : []).map(normalizarProduto);
  const garantias = (Array.isArray(listaG) ? listaG : []).map(normalizarGarantia);

  emitir('base:carregada', { produtos, garantias });
  return produtos;
}

export function limparCatalogoEmMemoria() {
  produtos = [];
  emitir('base:carregada', { produtos: [], garantias: [] });
}
