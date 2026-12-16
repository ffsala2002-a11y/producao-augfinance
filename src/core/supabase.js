// ============================================================
// SUPABASE — clientes da biblioteca (versão FIXA, não "@2").
// Versão fixa = o código que roda é o que foi testado, e uma
// atualização do CDN não muda o app sem você perceber.
// ============================================================

import { createClient } from 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.45.4/+esm';
import { CONFIG } from './config.js';

// Cliente do vendedor/importador: SEM sessão de login do Supabase.
// A identidade do vendedor é o par (token_id + session_key) validado no banco.
export const supabase = createClient(CONFIG.SUPABASE_URL, CONFIG.SUPABASE_ANON_KEY, {
  auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
});

// Cliente do administrador: guarda a sessão (e-mail + senha do Supabase Auth)
// em storage próprio, para não se misturar com o do app.
let admin;
export function supabaseAdmin() {
  admin ??= createClient(CONFIG.SUPABASE_URL, CONFIG.SUPABASE_ANON_KEY, {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: false,
      storageKey: 'aug-admin-auth',
    },
  });
  return admin;
}
