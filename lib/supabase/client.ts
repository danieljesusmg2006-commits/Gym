import { createClient, type SupabaseClient } from "@supabase/supabase-js";

let browserClient: SupabaseClient | null = null;

function getSupabaseCredentials() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() ?? "";
  const publicKey =
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim() ||
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY?.trim() ||
    "";

  return { url, publicKey };
}

export function isSupabaseConfigured(): boolean {
  const { url, publicKey } = getSupabaseCredentials();
  return (
    url.startsWith("https://") &&
    !url.includes("tu-proyecto") &&
    publicKey.length > 10 &&
    !publicKey.includes("tu-clave")
  );
}

export function getSupabaseBrowserClient(): SupabaseClient | null {
  if (!isSupabaseConfigured()) {
    return null;
  }

  if (!browserClient) {
    const { url, publicKey } = getSupabaseCredentials();
    browserClient = createClient(url, publicKey, {
      auth: {
        persistSession: false,
      },
    });
  }

  return browserClient;
}
