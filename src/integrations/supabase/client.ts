import { createClient } from "@supabase/supabase-js";

const supabaseUrl = (import.meta.env.VITE_SUPABASE_URL || "").trim();
const supabaseKey = (import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY || "").trim();

export const isSupabaseConfigured =
  Boolean(supabaseUrl) &&
  Boolean(supabaseKey) &&
  !supabaseUrl.includes("YOUR_PROJECT_REF");

export const supabase = createClient(
  supabaseUrl || "https://placeholder-project.supabase.co",
  supabaseKey || "placeholder-anon-key",
  {
    auth: {
      storage: typeof window !== "undefined" ? window.localStorage : undefined,
      persistSession: true,
      autoRefreshToken: true,
    },
  },
);

export async function extractEdgeError(
  data: unknown,
  error: { message?: string; context?: Response } | null,
  fallback: string,
): Promise<string> {
  if (data && typeof data === "object" && "error" in data && typeof (data as any).error === "string") {
    return (data as any).error;
  }
  if (error?.context && typeof error.context.clone === "function") {
    try {
      const json = await error.context.clone().json();
      if (json && typeof json.error === "string" && json.error.trim()) {
        return json.error;
      }
    } catch {
      // ignore non-JSON body
    }
  }
  return error?.message || fallback;
}
