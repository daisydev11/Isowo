/**
 * The Supabase connection. The app runs in one of two modes:
 *   - both VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY set: data lives in Supabase;
 *   - either one missing: data lives in this browser (demo and preview builds).
 * Nothing outside `src/services` and `src/lib` should import the client.
 */
import { createClient, type SupabaseClient } from '@supabase/supabase-js'

const url = (import.meta.env.VITE_SUPABASE_URL ?? '').trim()
const anonKey = (import.meta.env.VITE_SUPABASE_ANON_KEY ?? '').trim()

export const isSupabaseConfigured = url.length > 0 && anonKey.length > 0

let client: SupabaseClient | null = null

/** Created on first use, so the browser-only mode never opens a connection. */
export function getSupabase(): SupabaseClient {
  if (!isSupabaseConfigured) throw new Error('Supabase is not configured. Set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY.')
  if (!client) {
    client = createClient(url, anonKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        // Emailed links (password reset, confirm email) carry the session in the URL.
        detectSessionInUrl: true,
        storageKey: 'isowo.auth',
      },
    })
  }
  return client
}
