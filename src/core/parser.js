// ============================================================
// PARSER — converte os arquivos .txt do ERP em produtos/garantias.
// Funções puras: texto entra, lista sai. Sem DOM, sem rede.
// ============================================================

import { CONFIG } from './config.js';
import { parsePrecoSeguro } from './format.js';

export class ErroArquivo extends Error {}

// Lê um arquivo de texto respeitando o limite de tamanho.
export function lerArquivoTexto(arquivo) {
  return new Promise((resolve, reject) => {
    if (!arquivo) return reject(new ErroArquivo('Nenhum arquivo selecionado.'));
    if (arquivo.size > CONFIG.LIMITE_ARQUIVO_MB * 1024 * 1024) {
      return reject(new ErroArquivo(`Arquivo muito grande (máximo ${CONFIG.LIMITE_ARQUIVO_MB} MB).`));
    }
    const leitor = new FileReader();
    leitor.onload = e => {
      try {
        const bytes = new Uint8Array(e.target.result);
        let encoding = 'utf-8';
        // Detecta os formatos mais comuns de TXT exportado por ERP/Windows.
        if (bytes[0] === 0xFF && bytes[1] === 0xFE) encoding = 'utf-16le';
        else if (bytes[0] === 0xFE && bytes[1] === 0xFF) encoding = 'utf-16be';
        else if (bytes[0] === 0xEF && bytes[1] === 0xBB && bytes[2] === 0xBF) encoding = 'utf-8';

        let texto = new TextDecoder(encoding).decode(bytes);
        // Alguns TXT antigos são ANSI/Windows-1252 e não têm BOM.
        if (encoding === 'utf-8' && texto.includes('\uFFFD')) {
          texto = new TextDecoder('windows-1252').decode(bytes);
        }
        resolve(texto.replace(/^\uFEFF/, '').replace(/\0/g, ''));
      } catch {
        // Fallback compatível com arquivos de texto comuns.
        const fallback = new FileReader();
        fallback.onload = ev => resolve(String(ev.target.result ?? '').replace(/^\uFEFF/, '').replace(/\0/g, ''));
        fallback.onerror = () => reject(new ErroArquivo('Não foi possível ler o arquivo.'));
        fallback.readAsText(arquivo, 'windows-1252');
      }
    };
    leitor.onerror = () => reject(new ErroArquivo('Não foi possível ler o arquivo.'));
    leitor.readAsArrayBuffer(arquivo);
  });
}

function dividirLinhas(txt) {
  const linhas = String(txt ?? '').replace(/^\uFEFF/, '').replace(/\0/g, '').split(/\r\n|\n|\r/);
  if (linhas.length > CONFIG.LIMITE_LINHAS) {
    throw new ErroArquivo(`Arquivo com linhas demais (máximo ${CONFIG.LIMITE_LINHAS.toLocaleString('pt-BR')}).`);
  }
  return linhas;
}

// ---------- PRODUTOS ----------

export function parseProdutos(txt) {
  const produtos = [];
  let grupoAtual = '';

  for (const linhaOriginal of dividirLinhas(txt)) {
    // Remove sequências ANSI e caracteres de controle que alguns ERPs exportam.
    const linha = linhaOriginal.replace(/\u001b\[[0-?]*[ -/]*[@-~]/g, '').replace(/[\x00-\x08\x0B\x0C\x0E-\x1F]/g, '');
    if (!linha.trim().startsWith('*')) continue;

    const grupo = linha.substring(3, 5).trim() || grupoAtual;
    const nce = linha.substring(6, 12).trim();
    const cor = linha.substring(18, 38).trim();
    const descricaoBruta = linha.substring(39).trim();
    const { saldo, preco } = extrairValoresFinais(linha);

    if (grupo) grupoAtual = grupo;

    produtos.push({
      descricao: limparDescricao(descricaoBruta),
      nce,
      grupo: grupoAtual,
      cor,
      saldo: Number(saldo) || 0,
      preco: Number(preco) || 0,
    });
  }

  return produtos;
}

// Saldo = primeiro valor da linha; preço = último.
function extrairValoresFinais(linha) {
  const valores = linha?.match(/\d+(?:[.,]\d{3})*\.\d{2}\b/g);
  if (!valores || valores.length < 2) return { saldo: 0, preco: 0 };

  const saldo = parseFloat(valores[0]) || 0;
  const precoLimpo = valores[valores.length - 1].replace(/[.,](?=\d{3}\.)/g, '');

  return { saldo, preco: Number(precoLimpo) || 0 };
}

// Corta a descrição no primeiro número "solto" (3.00, 199.00...).
function limparDescricao(desc) {
  if (!desc || typeof desc !== 'string') return '';
  const palavras = [];
  for (const token of desc.trim().split(/\s+/)) {
    if (/^\d+\.\d+$/.test(token)) break;
    palavras.push(token);
  }
  return palavras.join(' ').trim();
}

// ---------- GARANTIAS ----------

export function parseGarantias(txt) {
  // Linha de dado: "Alm Grupo NCE Descrição ... SubGru Cod.AON SEGURO1 [SEGURO2]".
  // Os preços são sempre os últimos valores da linha (o 2º pode estar vazio).
  // Ancorar no fim evita pegar números da descrição ("0,75L", "1,88M") e
  // cabeçalhos ("EM: 12.11.2026"). Aceita milhar: 817.40 | 1,307.90 | 1.307,90.
  const VALOR = '(\\d+(?:[.,]\\d{3})*[.,]\\d{2})';
  const LINHA = new RegExp(`^\\s*\\d+\\s+\\d+\\s+(\\d{4,})\\s.*?\\s${VALOR}(?:\\s+${VALOR})?\\s*$`);

  return dividirLinhas(txt)
    .map(linha => {
      const m = linha.match(LINHA);
      if (!m) return null;
      return { nce: m[1], g1: parsePrecoSeguro(m[2]) || 0, g2: parsePrecoSeguro(m[3]) || 0 };
    })
    .filter(Boolean);
}
