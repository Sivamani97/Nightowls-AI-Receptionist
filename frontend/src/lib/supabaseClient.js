import { createClient } from "@supabase/supabase-js";

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL?.trim();
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY?.trim();
const apiUrl = import.meta.env.VITE_API_URL?.trim();

const missingVars = [];
if (!supabaseUrl) missingVars.push("VITE_SUPABASE_URL");
if (!supabaseAnonKey) missingVars.push("VITE_SUPABASE_ANON_KEY");
if (!apiUrl) missingVars.push("VITE_API_URL");

export const envConfigError =
  missingVars.length > 0
    ? `Missing required frontend environment variable(s): ${missingVars.join(", ")}. Copy frontend/.env.example to frontend/.env and configure all values.`
    : null;

export const API_BASE_URL = apiUrl ? apiUrl.replace(/\/+$/, "") : "";

export const supabase = envConfigError
  ? null
  : createClient(supabaseUrl, supabaseAnonKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
      },
    });
