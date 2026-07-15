/**
 * Public MAMAbase (Supabase) client config — same values shipped in
 * dxsh.blxckbook.jexxx.us / dxsh.nxt.jexxx.us browser bundles.
 * RLS + the user's Clerk JWT scope vault access; never bundle SUPABASE_KEY
 * (service role) in the desktop app.
 */
export const MAMABASE_SUPABASE_URL =
  "https://yhemdcbzdangqkthqfsd.supabase.co" as const;

export const MAMABASE_SUPABASE_ANON_KEY =
  "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InloZW1kY2J6ZGFuZ3FrdGhxZnNkIiwicm9sZSI6ImFub24iLCJpYXQiOjE3Njc5ODkxMTAsImV4cCI6MjA4MzU2NTExMH0.wha-yDwilbLKo3nXk1bYoDMsQfBKRw_YPhpeAmHtYzU" as const;

/** Env vars injected into the embedded JEXXXUS | CLI PTY (aliases match jexxx.us-cli loadUserEnv). */
export function kingdomCliEnv(): Record<string, string> {
  return {
    JEXXXUS_EMBEDDED: "1",
    JEXXXUS_API_URL: "https://api.jexxx.us",
    SUPABASE_URL: MAMABASE_SUPABASE_URL,
    SUPABASE_ANON_KEY: MAMABASE_SUPABASE_ANON_KEY,
    VITE_SUPABASE_URL: MAMABASE_SUPABASE_URL,
    VITE_SUPABASE_ANON_KEY: MAMABASE_SUPABASE_ANON_KEY,
    NEXT_PUBLIC_SUPABASE_URL: MAMABASE_SUPABASE_URL,
    NEXT_PUBLIC_SUPABASE_ANON_KEY: MAMABASE_SUPABASE_ANON_KEY,
  };
}