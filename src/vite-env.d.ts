/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_ROUTER?: 'memory' | 'browser'
  /** Supabase project URL. Leave both unset to keep data in the browser. */
  readonly VITE_SUPABASE_URL?: string
  /** Supabase anon (publishable) key. Never the service-role key. */
  readonly VITE_SUPABASE_ANON_KEY?: string
}
