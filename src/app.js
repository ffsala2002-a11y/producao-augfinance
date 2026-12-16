// ============================================================
// APP — ponto de entrada do aplicativo do vendedor.
// Só liga os módulos; a lógica de cada parte fica em
// src/features/<nome>/ e a infraestrutura em src/core e src/ui.
// ============================================================

import { iniciarRotas, irParaRota } from './ui/rotas.js';
import { iniciarEstadoVazio } from './ui/estadoVazio.js';
import { iniciarConexao } from './ui/conexao.js';
import { registrarPWA } from './core/pwa.js';
import { iniciarBloqueioVersao } from './core/versao.js';

import { iniciarGuarda } from './features/acesso/guarda.js';
import { carregarCatalogo } from './features/produtos/catalogo.js';
import { iniciarBancoImagens } from './core/imagens.js';
import { iniciarBusca } from './features/produtos/busca.js';
import { iniciarScanner } from './features/produtos/scanner.js';
import { iniciarVoz } from './features/produtos/voz.js';
import { iniciarLupa } from './features/produtos/lupa.js';
import { iniciarCarrinho } from './features/carrinho/carrinho.js';
import { iniciarFinanciamento } from './features/financiamento/financiamento.js';
import { iniciarCartao } from './features/cartao/cartao.js';
import { iniciarCompartilhar } from './features/compartilhar/compartilhar.js';
import { iniciarFichaIA } from './features/ficha-ia/fichaIA.js';
import { iniciarEmprestimo } from './features/emprestimo/emprestimo.js';
import { iniciarMenu } from './features/menu/menu.js';
import { iniciarAvisoBase } from './features/base/avisoBase.js';
import { iniciarAvisoVencimento } from './features/acesso/avisoVencimento.js';

// 0) iOS Safari: não restaurar rolagem no reload (o cabeçalho "subia" da tela)
if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
const zerarRolagem = () => window.scrollTo(0, 0);
zerarRolagem();
window.addEventListener('pageshow', zerarRolagem);
window.addEventListener('orientationchange', () => setTimeout(zerarRolagem, 300));

// 0.1) App instalado com versão antiga: tela de atualização obrigatória.
iniciarBloqueioVersao();

// 1) Sem sessão válida o app nem abre (vai para o login).
if (iniciarGuarda()) {
  // 2) Interface
  iniciarRotas();
  iniciarEstadoVazio();
  iniciarConexao();
  registrarPWA();
  iniciarMenu();
  iniciarAvisoBase();
  iniciarAvisoVencimento();
  iniciarLupa();
  iniciarBusca();
  iniciarScanner();
  iniciarVoz();
  iniciarCarrinho();
  iniciarFinanciamento();
  iniciarCartao();
  iniciarCompartilhar();
  iniciarEmprestimo();
  iniciarFichaIA();

  irParaRota('home');

  // 3) Dados (em segundo plano)
  iniciarBancoImagens();
  carregarCatalogo().catch(() => { /* sessão inválida: a guarda já trata */ });
}
