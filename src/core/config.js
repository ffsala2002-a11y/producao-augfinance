// ============================================================
// CONFIG — único lugar com URLs, chaves públicas e limites.
// Nada aqui é segredo: a chave "anon" do Supabase é pública por
// definição. Quem protege os dados é o banco (RLS + funções RPC).
// ============================================================

// Raiz do site (ex.: https://augfinance.vercel.app/), calculada a partir
// deste arquivo. Assim os redirecionamentos funcionam em qualquer hospedagem.
const RAIZ = new URL('../../', import.meta.url);

export const CONFIG = Object.freeze({

  // ---- Supabase ----
  SUPABASE_URL: 'https://fkykscrjucytptwfgvrd.supabase.co',
  SUPABASE_ANON_KEY:
    'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImZreWtzY3JqdWN5dHB0d2ZndnJkIiwicm9sZSI6ImFub24iLCJpYXQiOjE3Nzc5OTUxMDIsImV4cCI6MjA5MzU3MTEwMn0.YRdXcvNRGH7bWGHLKpVj2-0L1ERZMCOr7lv4CQgH1Xg',

  // ---- Site ----
  BASE_URL: 'https://augfinance.vercel.app',

  // ---- Contato (botão "Peça seu token") ----
  WHATSAPP_SUPORTE: '5563999789035',

  // ---- Imagens dos produtos (repositório público no GitHub) ----
  IMAGENS_JSON:
    'https://raw.githubusercontent.com/ffsala2002-a11y/produtos-imagens/refs/heads/main/data/imagens.json',
  IMAGEM_VAZIA:
    'https://raw.githubusercontent.com/ffsala2002-a11y/produtos-imagens/main/img-produtos/sem_img.png',
  IMAGENS_POR_PRODUTO: 4,

  // ---- Sessão ----
  HEARTBEAT_MS: 30_000,

  // ---- Limites de importação (evita travar o celular / lotar o banco) ----
  LIMITE_ARQUIVO_MB: 8,
  LIMITE_LINHAS: 50_000,   // mesmo teto do banco (_importar)

  // ---- Admin (apenas para a interface; a checagem real é no banco) ----
  ADMIN_EMAIL: 'admin@augfinanceira.com',

  // ---- Páginas ----
  PAGINAS: Object.freeze({
    app: new URL('index.html', RAIZ).href,
    login: new URL('page/login/login.html', RAIZ).href,
    admin: new URL('page/admin/admin.html', RAIZ).href,
    importador: new URL('page/importador/importador.html', RAIZ).href,
    galeria: new URL('page/galeria/galeria.html', RAIZ).href,
  }),
});

export function irPara(pagina) {
  window.location.href = CONFIG.PAGINAS[pagina];
}
