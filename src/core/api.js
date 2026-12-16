// ============================================================
// API — TODA conversa com o banco passa por aqui.
//
// O app não lê nem grava tabelas diretamente: ele só chama
// funções (RPC) que conferem sessão/senha no servidor
// (ver supabase/01_funcoes.sql). Assim a chave "anon" pública
// não consegue listar lojas, senhas, tokens nem produtos.
// ============================================================

import { supabase, supabaseAdmin } from './supabase.js';
import { credenciais } from './sessao.js';

export class ErroApi extends Error {
  constructor(mensagem, { codigo, sessaoInvalida = false, rede = false } = {}) {
    super(mensagem);
    this.name = 'ErroApi';
    this.codigo = codigo;
    this.sessaoInvalida = sessaoInvalida;
    this.rede = rede;
  }
}

async function chamar(cliente, funcao, args = {}) {
  let resposta;
  try {
    resposta = await cliente.rpc(funcao, args);
  } catch (e) {
    throw new ErroApi('Sem conexão com o servidor.', { rede: true });
  }
  const { data, error } = resposta;
  if (error) {
    const msg = String(error.message || '');
    const sessaoInvalida = /sessao_invalida/.test(msg) || error.code === '28000';
    // Falha de rede costuma vir sem "code" do Postgres
    const rede = !error.code && /fetch|network|failed/i.test(msg);
    throw new ErroApi(
      sessaoInvalida ? 'Sessão encerrada.' : rede ? 'Sem conexão com o servidor.' : msg,
      { codigo: error.code, sessaoInvalida, rede }
    );
  }
  return data;
}

// Chamadas do vendedor: anexam token_id + session_key automaticamente.
function comSessao(funcao, extra = {}) {
  const cred = credenciais();
  if (!cred) throw new ErroApi('Sessão encerrada.', { sessaoInvalida: true });
  return chamar(supabase, funcao, { ...cred, ...extra });
}

async function alterarToken(id, campos) {
  const { error } = await supabaseAdmin().from('tokens').update(campos).eq('id', id);
  if (error) throw new ErroApi(error.message, { codigo: error.code });
}

export const api = {

  // ---------- Login / sessão do vendedor ----------
  login: ({ nome, sigla, senha, token }) =>
    chamar(supabase, 'login_app', { p_nome: nome, p_sigla: sigla, p_senha: senha, p_token: token }),

  // Versão mínima do app instalado (Cordova). Não exige login: roda antes do login.
  versaoApp: app => chamar(supabase, 'versao_app', { p_app: app }),

  heartbeat: () => comSessao('app_heartbeat'),
  logout: () => comSessao('app_logout'),

  // ---------- Dados da loja ----------
  produtos: () => comSessao('app_produtos'),
  garantias: () => comSessao('app_garantias'),

  // ---------- Empréstimo: produtos das outras lojas (só leitura) ----------
  buscarOutrasLojas: termo => comSessao('app_buscar_outras_lojas', { p_termo: String(termo) }),

  // ---------- Fichas técnicas (IA) ----------
  fichasExistentes: nces => comSessao('app_fichas_existentes', { p_nces: nces }),
  ficha: nce => comSessao('app_ficha', { p_nce: String(nce) }),

  // ---------- Importador (senha da loja) ----------
  verificarLoja: (sigla, senha) =>
    chamar(supabase, 'verificar_loja', { p_sigla: sigla, p_senha: senha }),
  importarBase: (sigla, senha, produtos, garantias) =>
    chamar(supabase, 'importar_base_loja', {
      p_sigla: sigla, p_senha: senha, p_produtos: produtos, p_garantias: garantias,
    }),
  apagarBase: (sigla, senha) =>
    chamar(supabase, 'apagar_base_loja', { p_sigla: sigla, p_senha: senha }),

  // ---------- Admin (exige login do Supabase Auth + e-mail admin no servidor) ----------
  admin: {
    lojas: () => chamar(supabaseAdmin(), 'admin_listar_lojas'),
    criarLoja: (nome, sigla, senha) =>
      chamar(supabaseAdmin(), 'admin_criar_loja', { p_nome: nome, p_sigla: sigla, p_senha: senha }),
    definirSenha: (sigla, senha) =>
      chamar(supabaseAdmin(), 'admin_definir_senha', { p_sigla: sigla, p_senha: senha }),
    gerarToken: (nome, expiracao) =>
      chamar(supabaseAdmin(), 'admin_gerar_token', { p_nome: nome, p_expiracao: expiracao }),
    importarBase: (sigla, produtos, garantias) =>
      chamar(supabaseAdmin(), 'admin_importar_base', {
        p_sigla: sigla, p_produtos: produtos, p_garantias: garantias,
      }),
    apagarBase: sigla => chamar(supabaseAdmin(), 'admin_apagar_base', { p_sigla: sigla }),
    apagarLoja: sigla => chamar(supabaseAdmin(), 'admin_apagar_loja', { p_sigla: sigla }),

    // Tokens: acesso direto à tabela, liberado pelas policies do admin.
    async tokens() {
      const { data, error } = await supabaseAdmin()
        .from('tokens')
        .select('id, token, nome_pessoa, ativo, data_expiracao, criado_em, session_key, last_activity, loja_sigla')
        .order('criado_em', { ascending: false });
      if (error) throw new ErroApi(error.message, { codigo: error.code });
      return data ?? [];
    },
    desativarToken: id => alterarToken(id, { ativo: false, session_key: null, last_activity: null }),
    reativarToken: id => alterarToken(id, { ativo: true }),
    forcarLogout: id => alterarToken(id, { session_key: null, last_activity: null }),
    async removerToken(id) {
      const { error } = await supabaseAdmin().from('tokens').delete().eq('id', id);
      if (error) throw new ErroApi(error.message, { codigo: error.code });
    },
  },
};
