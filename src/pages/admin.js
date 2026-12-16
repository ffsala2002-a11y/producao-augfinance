// ============================================================
// PÁGINA ADMIN — lojas, senhas, tokens, importação e exclusões.
// Login pelo Supabase Auth (e-mail + senha). Toda ação passa
// pelas funções admin_* do banco, que só aceitam o e-mail admin.
// ============================================================

import { api } from '../core/api.js';
import { CONFIG } from '../core/config.js';
import { supabaseAdmin } from '../core/supabase.js';
import { html, renderizar, aoClicar, $, $$ } from '../core/dom.js';
import { dataBR } from '../core/format.js';
import { parseProdutos, parseGarantias, lerArquivoTexto } from '../core/parser.js';
import { gerarSenha, SENHA_MIN } from '../core/senha.js';
import { mostrarStatus, limparStatus, comCarregando } from '../ui/status.js';
import { iniciarUploads, limparUploads } from '../ui/upload.js';
import { confirmar } from '../ui/confirmar.js';
import mostrarAlerta from '../ui/alerta.js';

const EM_USO_MS = 2 * 60 * 1000;

let lojas = [];
let tokens = [];

// ---------- Login ----------

function mostrarPainelAdmin() {
  $('#telaLoginAdmin').hidden = true;
  $('#telaAdmin').hidden = false;
  recarregarTudo();
}

$('#formAdmin').addEventListener('submit', async e => {
  e.preventDefault();
  const erro = $('#erroAdmin');
  limparStatus(erro);

  const email = $('#emailAdmin').value.trim();
  const senha = $('#senhaAdmin').value;
  if (!email || !senha) { mostrarStatus(erro, 'Informe e-mail e senha.', 'erro'); return; }

  await comCarregando($('#btnLoginAdmin'), async () => {
    const cliente = supabaseAdmin();
    const { data, error } = await cliente.auth.signInWithPassword({ email, password: senha });

    if (error || !data?.user) {
      mostrarStatus(erro, 'E-mail ou senha incorretos.', 'erro');
      return;
    }
    if (data.user.email !== CONFIG.ADMIN_EMAIL) {
      await cliente.auth.signOut();
      mostrarStatus(erro, 'Acesso negado.', 'erro');
      return;
    }
    $('#senhaAdmin').value = '';
    mostrarPainelAdmin();
  });
});

$('#btnLogoutAdmin').addEventListener('click', async () => {
  await supabaseAdmin().auth.signOut();
  window.location.reload();
});

// Sessão já aberta (voltou ao painel)
(async () => {
  const { data } = await supabaseAdmin().auth.getSession();
  if (data?.session?.user?.email === CONFIG.ADMIN_EMAIL) mostrarPainelAdmin();
})();

// ---------- Navegação entre painéis ----------

aoClicar(document, '[data-painel]', botao => {
  const id = botao.dataset.painel;
  $$('.painel').forEach(p => p.classList.toggle('ativo', p.id === `painel-${id}`));
  $$('.admin-nav__btn').forEach(b => b.classList.toggle('ativo', b === botao));
  window.scrollTo({ top: 0, behavior: 'smooth' });
});

// ---------- Utilitários de tela ----------

async function executar(statusId, botao, trabalho) {
  try {
    await comCarregando(botao, trabalho);
  } catch (erro) {
    mostrarStatus(statusId, erro.message || 'Algo deu errado.', 'erro');
  }
}

aoClicar(document, '[data-gerar-senha]', botao => {
  const campo = document.getElementById(botao.dataset.gerarSenha);
  campo.value = gerarSenha(12);
  campo.focus();
  campo.select();
});

async function copiar(texto, botao) {
  try {
    await navigator.clipboard.writeText(texto);
    const original = botao.innerHTML;
    botao.innerHTML = '<i class="fa-solid fa-check"></i> Copiado!';
    setTimeout(() => { botao.innerHTML = original; }, 1800);
  } catch {
    mostrarAlerta('Não foi possível copiar. Selecione e copie manualmente.', 'erro');
  }
}

// ---------- Lojas ----------

const opcoesLoja = () => html`${lojas.map(l => html`<option value="${l.sigla}">${l.nome} (${l.sigla})</option>`)}`;

async function carregarLojas() {
  lojas = (await api.admin.lojas()) ?? [];

  ['selectLoja', 'selectLojaApagar', 'selectLojaRemover', 'selectLojaSenha']
    .forEach(id => renderizar(document.getElementById(id), opcoesLoja()));

  $('#resLojas').textContent = lojas.length;

  const lista = $('#listaLojas');
  if (!lojas.length) {
    renderizar(lista, html`<p class="vazio">Nenhuma loja cadastrada ainda.</p>`);
    return;
  }

  renderizar(lista, html`${lojas.map(l => html`
    <div class="loja-card">
      <div class="loja-sigla">${l.sigla}</div>
      <div class="loja-dados">
        <div class="loja-nome">${l.nome}</div>
        <div class="loja-sub">${l.ultima_importacao ? `Base: ${dataBR(l.ultima_importacao)}` : 'Sem base importada'}</div>
      </div>
      <span class="selo ${l.tem_senha ? 'selo--sucesso' : 'selo--perigo'}">
        <i class="fa-solid ${l.tem_senha ? 'fa-lock' : 'fa-triangle-exclamation'}"></i>
        ${l.tem_senha ? 'Com senha' : 'Sem senha'}
      </span>
    </div>`)}`);
}

$('#btnCriarLoja').addEventListener('click', e => executar('statusCriarLoja', e.currentTarget, async () => {
  const nome = $('#nomeLoja').value.trim();
  const sigla = $('#siglaLoja').value.trim().toUpperCase();
  const senha = $('#senhaLoja').value;

  if (!nome || !sigla || !senha) throw new Error('Preencha todos os campos.');
  if (!/^[A-Z0-9]{3,10}$/.test(sigla)) throw new Error('A sigla deve ter de 3 a 10 letras ou números.');
  if (senha.length < SENHA_MIN) throw new Error(`A senha deve ter pelo menos ${SENHA_MIN} caracteres.`);

  await api.admin.criarLoja(nome, sigla, senha);
  mostrarStatus('statusCriarLoja', `Loja "${sigla}" criada! Anote a senha: ela não poderá ser exibida depois.`, 'sucesso', 12000);
  ['nomeLoja', 'siglaLoja', 'senhaLoja'].forEach(id => { document.getElementById(id).value = ''; });
  await carregarLojas();
}));

$('#btnSalvarSenha').addEventListener('click', e => executar('statusSenha', e.currentTarget, async () => {
  const sigla = $('#selectLojaSenha').value;
  const senha = $('#novaSenha').value;

  if (!sigla || !senha) throw new Error('Escolha a loja e informe a nova senha.');
  if (senha.length < SENHA_MIN) throw new Error(`A senha deve ter pelo menos ${SENHA_MIN} caracteres.`);

  await api.admin.definirSenha(sigla, senha);
  mostrarStatus('statusSenha', `Senha da loja "${sigla}" atualizada.`, 'sucesso');
  $('#novaSenha').value = '';
  await carregarTokens();
}));

// ---------- Tokens ----------

function situacaoToken(t) {
  if (!t.ativo) return { chave: 'desativado', rotulo: 'Desativado', icone: 'fa-ban', selo: 'selo--perigo' };
  if (new Date(t.data_expiracao) < new Date()) return { chave: 'expirado', rotulo: 'Expirado', icone: 'fa-clock', selo: 'selo--aviso' };
  if (t.session_key) {
    const recente = t.last_activity && Date.now() - new Date(t.last_activity).getTime() < EM_USO_MS;
    return recente
      ? { chave: 'em-uso', rotulo: 'Em uso', icone: 'fa-circle', selo: 'selo--info' }
      : { chave: 'ocioso', rotulo: 'Conectado (ocioso)', icone: 'fa-circle-pause', selo: 'selo--info' };
  }
  return { chave: 'ativo', rotulo: 'Livre', icone: 'fa-circle-check', selo: 'selo--sucesso' };
}

function cartaoToken(t) {
  const s = situacaoToken(t);
  const inativo = s.chave === 'desativado' || s.chave === 'expirado';
  return html`
    <div class="token-card ${inativo ? 'inativo' : ''}" data-id="${t.id}" data-token="${t.token}">
      <div class="token-card__topo">
        <div class="token-card__quem">
          <div class="token-card__nome">${t.nome_pessoa}</div>
          <div class="token-card__codigo">${t.token}</div>
        </div>
        <span class="selo ${s.selo}"><i class="fa-solid ${s.icone}"></i> ${s.rotulo}</span>
      </div>
      <div class="token-card__info">
        <span><i class="fa-regular fa-calendar"></i> Criado ${dataBR(t.criado_em)}</span>
        <span><i class="fa-regular fa-hourglass-half"></i> Expira ${dataBR(t.data_expiracao)}</span>
        ${t.loja_sigla && html`<span><i class="fa-solid fa-store"></i> ${t.loja_sigla}</span>`}
      </div>
      <div class="token-card__acoes">
        <button type="button" class="botao botao--sm botao--contorno" data-acao="copiar"><i class="fa-regular fa-copy"></i> Copiar</button>
        ${t.ativo && s.chave !== 'expirado'
          ? html`<button type="button" class="botao botao--sm botao--perigo" data-acao="desativar"><i class="fa-solid fa-ban"></i> Desativar</button>`
          : t.ativo ? '' : html`<button type="button" class="botao botao--sm botao--contorno" data-acao="reativar"><i class="fa-solid fa-rotate-left"></i> Reativar</button>`}
        ${t.session_key && html`<button type="button" class="botao botao--sm botao--aviso" data-acao="logout"><i class="fa-solid fa-unlock"></i> Forçar logout</button>`}
        <button type="button" class="botao botao--sm botao--contorno" data-acao="remover"><i class="fa-regular fa-trash-can"></i> Remover</button>
      </div>
    </div>`;
}

async function carregarTokens() {
  tokens = await api.admin.tokens();
  $('#totalTokens').textContent = tokens.length;

  const ativos = tokens.filter(t => ['ativo', 'em-uso', 'ocioso'].includes(situacaoToken(t).chave));
  $('#resTokens').textContent = ativos.length;
  $('#resEmUso').textContent = tokens.filter(t => situacaoToken(t).chave === 'em-uso').length;

  renderizar($('#listaTokens'), tokens.length
    ? html`${tokens.map(cartaoToken)}`
    : html`<p class="vazio">Nenhum token gerado ainda.</p>`);
}

$('#btnGerarToken').addEventListener('click', e => executar('statusGerarToken', e.currentTarget, async () => {
  const nome = $('#tokenNomePessoa').value.trim();
  const validade = $('#tokenExpiracao').value;
  if (!nome || !validade) throw new Error('Preencha o nome e a data de validade.');

  // o código é gerado no SERVIDOR (aleatoriedade criptográfica)
  const token = await api.admin.gerarToken(nome, validade);

  $('#tokenGeradoValor').textContent = token;
  $('#tokenGerado').hidden = false;
  $('#tokenNomePessoa').value = '';
  $('#tokenExpiracao').value = '';
  mostrarStatus('statusGerarToken', `Token gerado para ${nome}.`, 'sucesso');
  await carregarTokens();
}));

$('#btnCopiarToken').addEventListener('click', e =>
  copiar($('#tokenGeradoValor').textContent, e.currentTarget));

aoClicar($('#listaTokens'), '[data-acao]', async botao => {
  const card = botao.closest('.token-card');
  const id = card.dataset.id;
  const acao = botao.dataset.acao;

  try {
    if (acao === 'copiar') { await copiar(card.dataset.token, botao); return; }

    if (acao === 'desativar') {
      if (!await confirmar({ titulo: 'Desativar token?', texto: 'A pessoa perde o acesso imediatamente.', botao: 'Desativar' })) return;
      await api.admin.desativarToken(id);
    }
    if (acao === 'reativar') await api.admin.reativarToken(id);
    if (acao === 'logout') {
      if (!await confirmar({ titulo: 'Forçar logout?', texto: 'O aparelho é desconectado. O token continua válido e pode entrar de novo.', botao: 'Desconectar', perigo: false })) return;
      await api.admin.forcarLogout(id);
    }
    if (acao === 'remover') {
      if (!await confirmar({ titulo: 'Remover token?', texto: 'Remoção permanente.', botao: 'Remover' })) return;
      await api.admin.removerToken(id);
    }
    await carregarTokens();
  } catch (erro) {
    mostrarAlerta(erro.message || 'Não foi possível concluir.', 'erro');
  }
});

// ---------- Importar base ----------

const atualizarBotaoImportar = () => {
  $('#btnImportar').disabled = !($('#fileProd').files.length && $('#fileGar').files.length);
};
iniciarUploads(document, atualizarBotaoImportar);

$('#btnImportar').addEventListener('click', e => executar('statusImport', e.currentTarget, async () => {
  const sigla = $('#selectLoja').value;
  if (!sigla) throw new Error('Escolha a loja.');

  mostrarStatus('statusImport', 'Lendo arquivos…', 'info', 0);
  const [txtP, txtG] = await Promise.all([lerArquivoTexto($('#fileProd').files[0]), lerArquivoTexto($('#fileGar').files[0])]);
  const produtos = parseProdutos(txtP);
  const garantias = parseGarantias(txtG);
  if (!produtos.length) throw new Error('Nenhum produto encontrado no arquivo de produtos.');

  mostrarStatus('statusImport', `Enviando ${produtos.length} produtos e ${garantias.length} garantias…`, 'info', 0);
  const r = await api.admin.importarBase(sigla, produtos, garantias);
  if (!r?.ok) throw new Error(r?.erro === 'arquivo_grande_demais' ? 'Arquivo grande demais.' : 'A importação foi recusada.');

  mostrarStatus('statusImport', `${r.produtos} produtos e ${r.garantias} garantias importados em "${sigla}".`, 'sucesso');
  limparUploads(document);
  atualizarBotaoImportar();
  await carregarLojas();
}));

// ---------- Zona de risco ----------

$('#btnApagarBanco').addEventListener('click', e => executar('statusApagar', e.currentTarget, async () => {
  const sigla = $('#selectLojaApagar').value;
  if (!sigla) return;
  if (!await confirmar({ titulo: `Apagar banco de ${sigla}?`, texto: 'Todos os produtos e garantias da loja serão removidos.', botao: 'Apagar banco', exigir: sigla })) return;

  await api.admin.apagarBase(sigla);
  mostrarStatus('statusApagar', `Banco da loja "${sigla}" apagado.`, 'sucesso');
  await carregarLojas();
}));

$('#btnApagarLoja').addEventListener('click', e => executar('statusApagarLoja', e.currentTarget, async () => {
  const sigla = $('#selectLojaRemover').value;
  if (!sigla) return;
  if (!await confirmar({ titulo: `Apagar loja ${sigla}?`, texto: 'A loja e todos os dados dela serão removidos para sempre.', botao: 'Apagar loja', exigir: sigla })) return;

  await api.admin.apagarLoja(sigla);
  mostrarStatus('statusApagarLoja', `Loja "${sigla}" apagada.`, 'sucesso');
  await carregarLojas();
}));

// ---------- Carga inicial ----------

async function recarregarTudo() {
  try {
    await Promise.all([carregarLojas(), carregarTokens()]);
  } catch (erro) {
    mostrarAlerta(erro.message || 'Não foi possível carregar os dados.', 'erro', 5000);
  }
}
