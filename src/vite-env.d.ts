/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_ROUTER?: 'memory' | 'browser'
  /** Supabase project URL. Leave both unset to keep data in the browser. */
  readonly VITE_SUPABASE_URL?: string
  /** Supabase public client key (anon or publishable). Never the secret or service-role key. */
  readonly VITE_SUPABASE_ANON_KEY?: string
  /** Accepted as another name for VITE_SUPABASE_ANON_KEY. */
  readonly VITE_SUPABASE_PUBLISHABLE_KEY?: string
}
