// ============================================================
// PÁGINA DE LOGIN — valida os campos e chama login_app (RPC).
// Quem confere senha da loja, token e limite de tentativas é o
// BANCO; aqui só se cuida da tela.
// ============================================================

import { api } from '../core/api.js';
import { CONFIG, irPara } from '../core/config.js';
import * as sessao from '../core/sessao.js';
import { $ } from '../core/dom.js';
import { comCarregando } from '../ui/status.js';
import { iniciarBloqueioVersao } from '../core/versao.js';

const MENSAGENS = {
  credenciais_invalidas: 'Dados de acesso inválidos. Confira sigla, senha e token.',
  muitas_tentativas: 'Muitas tentativas. Aguarde alguns minutos e tente de novo.',
  token_em_uso: 'Este token está em uso em outro aparelho. Peça ao administrador para liberar.',
  dados_invalidos: 'Preencha os campos corretamente.',
};

// App instalado com versão antiga: tela de atualização obrigatória.
iniciarBloqueioVersao();

// Já existe sessão neste aparelho? Vai direto para o app
// (se ela não valer mais, o app limpa tudo e volta para cá).
if (sessao.obter()) irPara('app');

// ---------- Campos ----------

const form = $('#formLogin');
const campos = {
  nome: $('#nomeUsuario'),
  sigla: $('#siglaLoja'),
  senha: $('#senhaLogin'),
  token: $('#tokenAcesso'),
};
const erroGeral = $('#erroLogin');
const erroSigla = $('#erroSigla');

$('#linkToken').href =
  `https://wa.me/${CONFIG.WHATSAPP_SUPORTE}?text=${encodeURIComponent('Olá! Quero meu token de acesso')}`;

// Sigla e token sempre em maiúsculas, sem espaços
campos.sigla.addEventListener('input', () => {
  campos.sigla.value = campos.sigla.value.toUpperCase().replace(/[^A-Z0-9]/g, '');
  erroSigla.textContent = '';
});
campos.token.addEventListener('input', () => {
  campos.token.value = campos.token.value.toUpperCase().replace(/\s/g, '');
});

$('#verSenha').addEventListener('click', e => {
  const mostrar = campos.senha.type === 'password';
  campos.senha.type = mostrar ? 'text' : 'password';
  e.currentTarget.querySelector('i').className = `fa-solid ${mostrar ? 'fa-eye-slash' : 'fa-eye'}`;
  e.currentTarget.setAttribute('aria-label', mostrar ? 'Ocultar senha' : 'Mostrar senha');
});

// ---------- Erros ----------

let timerErro;
function mostrarErro(msg) {
  erroGeral.textContent = msg;
  erroGeral.classList.add('active');
  form.classList.remove('tremer');
  void form.offsetWidth;
  form.classList.add('tremer');
  navigator.vibrate?.(80);
  clearTimeout(timerErro);
  timerErro = setTimeout(() => erroGeral.classList.remove('active'), 5000);
}

// ---------- Envio ----------

form.addEventListener('submit', async e => {
  e.preventDefault();
  erroGeral.classList.remove('active');

  const dados = {
    nome: campos.nome.value.trim(),
    sigla: campos.sigla.value.trim().toUpperCase(),
    senha: campos.senha.value,
    token: campos.token.value.trim().toUpperCase(),
  };

  if (!dados.nome || !dados.sigla || !dados.senha || !dados.token) {
    mostrarErro('Preencha todos os campos.');
    return;
  }
  if (dados.sigla.length < 3) {
    erroSigla.textContent = 'A sigla deve ter pelo menos 3 caracteres.';
    return;
  }

  const botao = $('#btnEntrar');

  try {
    const r = await comCarregando(botao, () => api.login(dados));

    if (!r?.ok) {
      mostrarErro(MENSAGENS[r?.erro] ?? MENSAGENS.credenciais_invalidas);
      return;
    }

    sessao.salvar({
      nome: dados.nome,
      sigla: r.sigla,
      nomeLoja: r.nome_loja,
      tokenId: r.token_id,
      sessionKey: r.session_key,
    });

    $('#carregando').hidden = false;
    setTimeout(() => irPara('app'), 700);
  } catch (erro) {
    mostrarErro(erro.rede ? 'Sem conexão. Verifique a internet e tente de novo.' : 'Não foi possível entrar agora. Tente novamente.');
  }
});
