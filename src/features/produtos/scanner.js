// ============================================================
// SCANNER — leitor de código de barras pela câmera.
// Usa BarcodeDetector (nativo) e, se faltar (iPhone/Safari), Quagga
// decodificando os quadros do MESMO vídeo (uma única câmera aberta).
// ============================================================

import { html, renderizar, $ } from '../../core/dom.js';
import { garantirCameraCordova } from '../../core/cordova.js';
import { moeda } from '../../core/format.js';
import mostrarAlerta from '../../ui/alerta.js';
import { listaProdutos } from './catalogo.js';
import { adicionarCarrinho } from '../carrinho/carrinho.js';

const MESMO_CODIGO_MS = 2000;

let stream = null;
let detector = null;
let rodando = false;
let contador = 0;
let ultimoCodigo = null;
let ultimoTempo = 0;
let audioCtx = null;
let video = null;
let sessao = 0;           // invalida loops antigos ao fechar/reabrir
let confirmacao = { nce: null, vezes: 0 };

function beep() {
  try {
    audioCtx ??= new (window.AudioContext || window.webkitAudioContext)();
    if (audioCtx.state === 'suspended') audioCtx.resume();
    const osc = audioCtx.createOscillator();
    const ganho = audioCtx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(1200, audioCtx.currentTime);
    ganho.gain.setValueAtTime(0.25, audioCtx.currentTime);
    osc.connect(ganho);
    ganho.connect(audioCtx.destination);
    osc.start();
    osc.stop(audioCtx.currentTime + 0.08);
  } catch { /* sem áudio: segue sem beep */ }
}

// Código de barras → NCE (6 últimos dígitos)
export function extrairNCE(codigo) {
  const limpo = String(codigo).replace(/\D/g, '');
  if (limpo.startsWith('01') && limpo.length >= 14) return limpo.substring(2, 16).slice(-6);
  return limpo.slice(-6);
}

// Pisca a moldura (verde = leu, vermelho = não achou) e vibra
function feedback(tipo) {
  const area = $('#scannerArea');
  area.classList.remove('lido', 'erro');
  void area.offsetWidth;                      // reinicia a transição
  area.classList.add(tipo);
  setTimeout(() => area.classList.remove(tipo), 700);
  try { navigator.vibrate?.(tipo === 'lido' ? 60 : [40, 40, 40]); } catch { /* sem vibração */ }
}

function processarCodigo(codigo) {
  const nce = extrairNCE(codigo);
  const agora = Date.now();
  if (nce === ultimoCodigo && agora - ultimoTempo < MESMO_CODIGO_MS) return;
  ultimoCodigo = nce;
  ultimoTempo = agora;

  const produto = listaProdutos().find(p => p.nce === nce);
  if (!produto) {
    feedback('erro');
    mostrarAlerta('Produto não encontrado', 'erro');
    return;
  }

  adicionarCarrinho(produto);
  beep();
  contador++;
  const cont = $('#contadorLeitura');
  cont.textContent = contador;
  cont.classList.remove('bump');
  void cont.offsetWidth;
  cont.classList.add('bump');
  renderizar($('#ultimoProduto'), html`
    <span class="nome">${produto.descricao}</span>
    <span class="preco-scan">${moeda(produto.preco)}</span>`);
  feedback('lido');
}

async function repetir(id) {
  if (!rodando || id !== sessao) return;
  try {
    if (video.readyState >= 2) {
      const codigos = await detector.detect(video);
      if (codigos.length) processarCodigo(codigos[0].rawValue);
    }
  } catch { /* quadro sem código */ }
  requestAnimationFrame(() => repetir(id));
}

// ---------- Fallback (iPhone/Safari): Quagga lê quadros do nosso vídeo ----------

const canvas = document.createElement('canvas');

// Recorta a faixa central do quadro (onde fica a mira), já na proporção visível
function quadroRecortado() {
  const vw = video.videoWidth, vh = video.videoHeight;
  if (!vw || !vh) return null;
  const caixa = $('#scanner-container');
  const prop = (caixa.clientWidth || 4) / (caixa.clientHeight || 3);
  let visW = vw, visH = vw / prop;                 // área visível (object-fit: cover)
  if (visH > vh) { visH = vh; visW = vh * prop; }
  const cw = visW * 0.92, ch = visH * 0.62;
  const cx = (vw - cw) / 2, cy = (vh - ch) / 2;
  const escala = Math.min(1, 960 / cw);
  canvas.width = Math.round(cw * escala);
  canvas.height = Math.round(ch * escala);
  canvas.getContext('2d').drawImage(video, cx, cy, cw, ch, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL('image/jpeg', 0.85);
}

function decodificar(src, largura) {
  return new Promise(resolve => {
    try {
      window.Quagga.decodeSingle({
        src,
        numOfWorkers: 0,                            // sem Web Worker (evita bloqueio de CSP/iOS)
        locate: true,
        inputStream: { size: largura },
        locator: { patchSize: 'medium', halfSample: false },
        decoder: { readers: ['ean_reader', 'code_128_reader'] },
      }, r => resolve(r?.codeResult?.code || null));
    } catch { resolve(null); }
  });
}

async function repetirQuagga(id) {
  if (!rodando || id !== sessao) return;
  try {
    const src = quadroRecortado();
    if (src) {
      const codigo = await decodificar(src, canvas.width);
      if (id !== sessao) return;
      if (codigo) {
        // exige 2 leituras iguais seguidas (reduz falso positivo do Quagga)
        const nce = extrairNCE(codigo);
        confirmacao = confirmacao.nce === nce ? { nce, vezes: confirmacao.vezes + 1 } : { nce, vezes: 1 };
        if (confirmacao.vezes >= 2) processarCodigo(codigo);
      } else {
        confirmacao = { nce: null, vezes: 0 };
      }
    }
  } catch { /* quadro sem código */ }
  setTimeout(() => repetirQuagga(id), 120);
}

// Lanterna: só aparece se a câmera do aparelho tiver
function prepararLanterna() {
  const btn = $('#btnLanterna');
  const track = stream?.getVideoTracks()[0];
  const suporta = !!track?.getCapabilities?.().torch;
  btn.hidden = !suporta;
  btn.classList.remove('ligada');
  btn.onclick = async () => {
    const ligar = !btn.classList.contains('ligada');
    try {
      await track.applyConstraints({ advanced: [{ torch: ligar }] });
      btn.classList.toggle('ligada', ligar);
    } catch { mostrarAlerta('Não foi possível usar a lanterna.', 'erro'); }
  };
}

function mensagemErroCamera(erro) {
  switch (erro?.name) {
    case 'NotAllowedError':
    case 'SecurityError':
      return 'Permissão da câmera negada. Libere em Ajustes do navegador.';
    case 'NotFoundError':
    case 'OverconstrainedError':
      return 'Nenhuma câmera encontrada neste aparelho.';
    case 'NotReadableError':
      return 'A câmera está em uso por outro app. Feche-o e tente de novo.';
    default:
      return 'Erro ao acessar câmera';
  }
}

async function abrirCamera() {
  const tentativas = [
    { video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 720 } }, audio: false },
    { video: true, audio: false },                  // último recurso (qualquer câmera)
  ];
  let ultimoErro;
  for (const c of tentativas) {
    try { return await navigator.mediaDevices.getUserMedia(c); }
    catch (e) {
      ultimoErro = e;
      if (e?.name === 'NotAllowedError' || e?.name === 'SecurityError') break;
    }
  }
  throw ultimoErro;
}

async function iniciar() {
  if (rodando) return;
  const container = $('#scanner-container');
  $('#scannerOverlay').classList.add('active');
  contador = 0;
  confirmacao = { nce: null, vezes: 0 };
  $('#contadorLeitura').textContent = '0';
  $('#ultimoProduto').replaceChildren();

  // iOS: o áudio só é liberado dentro do toque do usuário
  try {
    audioCtx ??= new (window.AudioContext || window.webkitAudioContext)();
    audioCtx.resume?.();
  } catch { /* sem áudio */ }

  if (!navigator.mediaDevices?.getUserMedia) {
    mostrarAlerta('Este navegador não permite usar a câmera (precisa de HTTPS).', 'erro');
    parar();
    return;
  }

  try {
    await garantirCameraCordova();
    stream = await abrirCamera();
  } catch (erro) {
    mostrarAlerta(mensagemErroCamera(erro), 'erro');
    parar();
    return;
  }

  video = document.createElement('video');
  video.setAttribute('playsinline', '');
  video.setAttribute('webkit-playsinline', '');
  video.muted = true;                                // iOS exige mudo para autoplay
  video.setAttribute('muted', '');
  video.autoplay = true;
  video.srcObject = stream;
  container.replaceChildren(video);
  try { await video.play(); } catch { /* o autoplay assume */ }
  prepararLanterna();

  const id = ++sessao;
  rodando = true;

  if ('BarcodeDetector' in window) {
    try {
      detector = new window.BarcodeDetector({ formats: ['ean_13', 'code_128'] });
      repetir(id);
      mostrarAlerta('Scanner ativo', 'sucesso');
      return;
    } catch { /* cai no modo compatível */ }
  }

  if (typeof window.Quagga === 'undefined') {
    mostrarAlerta('Scanner indisponível neste navegador.', 'erro');
    parar();
    return;
  }
  mostrarAlerta('Modo compatível ativado', 'info');
  repetirQuagga(id);
}

function parar() {
  rodando = false;
  sessao++;
  stream?.getTracks().forEach(t => t.stop());
  stream = null;
  if (video) { video.srcObject = null; video = null; }
  $('#scanner-container')?.replaceChildren();
  $('#scannerOverlay')?.classList.remove('active');
}

export function iniciarScanner() {
  $('#btn-scan')?.addEventListener('click', iniciar);
  $('#fecharScanner')?.addEventListener('click', parar);
  $('#concluirScanner')?.addEventListener('click', parar);
}