import { createClient, SupabaseClient } from '@supabase/supabase-js';

let _client: SupabaseClient | null = null;

function getEnv(): { url: string; key: string } {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL || '';
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || '';
  return { url, key };
}

export function supabaseServer(): SupabaseClient {
  if (_client) return _client;
  const { url, key } = getEnv();
  if (!url || !key) {
    throw new Error('Supabase env vars are missing. Set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY.');
  }
  _client = createClient(url, key, { auth: { persistSession: false } });
  return _client;
}

// browser-friendly export — also lazy; safe to import in client code.
export function supabaseBrowser(): SupabaseClient {
  return supabaseServer();
}

// Kept for back-compat with any direct `supabase` imports.
export const supabase: SupabaseClient = new Proxy({} as SupabaseClient, {
  get(_target, prop) {
    const c = supabaseServer();
    // @ts-ignore
    const v = c[prop];
    return typeof v === 'function' ? v.bind(c) : v;
  },
});
