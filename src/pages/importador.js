// ============================================================
// PÁGINA IMPORTADOR — a loja se identifica com sigla + senha e
// envia a base. A senha fica só na memória desta aba e é
// conferida pelo BANCO a cada operação (nunca guardada).
// ============================================================

import { api } from '../core/api.js';
import { $ } from '../core/dom.js';
import { parseProdutos, parseGarantias, lerArquivoTexto } from '../core/parser.js';
import { mostrarStatus, limparStatus, comCarregando } from '../ui/status.js';
import { iniciarUploads, limparUploads } from '../ui/upload.js';
import { confirmar } from '../ui/confirmar.js';

const ERROS = {
  credenciais_invalidas: 'Sigla ou senha incorretos.',
  muitas_tentativas: 'Muitas tentativas. Aguarde alguns minutos.',
  dados_invalidos: 'Dados inválidos.',
  arquivo_grande_demais: 'Arquivo grande demais.',
};

// Estado desta aba (não vai para localStorage)
let loja = null;          // { sigla, nome }
let senha = '';

function reiniciar() {
  loja = null;
  senha = '';
  $('#secaoImportar').hidden = true;
  $('#topoBadge').hidden = true;
}

// ---------- Verificar ----------

$('#verSenha').addEventListener('click', e => {
  const campo = $('#inputSenha');
  const mostrar = campo.type === 'password';
  campo.type = mostrar ? 'text' : 'password';
  e.currentTarget.querySelector('i').className = `fa-solid ${mostrar ? 'fa-eye-slash' : 'fa-eye'}`;
});

$('#inputSigla').addEventListener('input', e => {
  e.target.value = e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '');
});

$('#formVerificar').addEventListener('submit', async e => {
  e.preventDefault();
  const sigla = $('#inputSigla').value.trim().toUpperCase();
  const digitada = $('#inputSenha').value;

  if (!sigla || !digitada) {
    mostrarStatus('statusVerificar', 'Preencha a sigla e a senha.', 'erro');
    return;
  }

  try {
    await comCarregando($('#btnVerificar'), async () => {
      const r = await api.verificarLoja(sigla, digitada);
      if (!r?.ok) {
        reiniciar();
        mostrarStatus('statusVerificar', ERROS[r?.erro] ?? ERROS.credenciais_invalidas, 'erro');
        return;
      }

      loja = { sigla: r.sigla, nome: r.nome };
      senha = digitada;
      $('#inputSenha').value = '';

      $('#lojaInfoNome').textContent = r.nome;
      $('#lojaInfoSigla').textContent = `Sigla: ${r.sigla}`;
      $('#topoBadge').textContent = r.sigla;
      $('#topoBadge').hidden = false;
      $('#secaoImportar').hidden = false;
      mostrarStatus('statusVerificar', 'Loja verificada com sucesso.', 'sucesso');
    });
  } catch (erro) {
    mostrarStatus('statusVerificar', erro.rede ? 'Sem conexão com a internet.' : 'Não foi possível verificar agora.', 'erro');
  }
});

// ---------- Importar ----------

const atualizarBotao = () => {
  $('#btnImportar').disabled = !($('#fileProd').files.length && $('#fileGar').files.length);
};
iniciarUploads(document, atualizarBotao);

$('#btnImportar').addEventListener('click', async e => {
  if (!loja) return;

  try {
    await comCarregando(e.currentTarget, async () => {
      mostrarStatus('statusImportar', 'Lendo arquivos…', 'info', 0);
      const [txtP, txtG] = await Promise.all([
        lerArquivoTexto($('#fileProd').files[0]),
        lerArquivoTexto($('#fileGar').files[0]),
      ]);

      const produtos = parseProdutos(txtP);
      const garantias = parseGarantias(txtG);
      if (!produtos.length) throw new Error('Nenhum produto encontrado no arquivo de produtos.');

      mostrarStatus('statusImportar', `Enviando ${produtos.length} produtos e ${garantias.length} garantias…`, 'info', 0);
      const r = await api.importarBase(loja.sigla, senha, produtos, garantias);

      if (!r?.ok) throw new Error(ERROS[r?.erro] ?? 'A importação foi recusada.');

      mostrarStatus('statusImportar', `${r.produtos} produtos e ${r.garantias} garantias importados.`, 'sucesso');
      limparUploads(document);
      atualizarBotao();
    });
  } catch (erro) {
    mostrarStatus('statusImportar', erro.message || 'Falha na importação.', 'erro');
  }
});

// ---------- Apagar ----------

$('#btnApagar').addEventListener('click', async e => {
  if (!loja) return;
  const botao = e.currentTarget;      // (e.currentTarget some depois de um await)

  const ok = await confirmar({
    titulo: `Apagar banco de ${loja.sigla}?`,
    texto: 'Todos os produtos e garantias desta loja serão removidos. Não dá para desfazer.',
    botao: 'Apagar banco',
    exigir: loja.sigla,
  });
  if (!ok) return;

  limparStatus('statusApagar');
  try {
    await comCarregando(botao, async () => {
      const r = await api.apagarBase(loja.sigla, senha);
      if (!r?.ok) throw new Error(ERROS[r?.erro] ?? 'Não foi possível apagar.');
      mostrarStatus('statusApagar', `Banco da loja "${loja.sigla}" apagado.`, 'sucesso');
    });
  } catch (erro) {
    mostrarStatus('statusApagar', erro.message, 'erro');
  }
});
