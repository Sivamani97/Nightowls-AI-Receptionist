import { API_BASE_URL, envConfigError, supabase } from "./supabaseClient";

async function buildAuthorizedRequest(path, options = {}) {
  if (envConfigError || !supabase) {
    throw new Error(envConfigError || "Supabase client is not configured.");
  }

  const normalizedPath = path.startsWith("/") ? path : `/${path}`;
  const url = `${API_BASE_URL}${normalizedPath}`;

  const {
    data: { session },
  } = await supabase.auth.getSession();

  const headers = new Headers(options.headers || {});
  if (session?.access_token && !headers.has("Authorization")) {
    headers.set("Authorization", `Bearer ${session.access_token}`);
  }
  if (
    options.body &&
    !(options.body instanceof FormData) &&
    !headers.has("Content-Type")
  ) {
    headers.set("Content-Type", "application/json");
  }

  const response = await fetch(url, {
    ...options,
    headers,
  });

  if (response.status === 401) {
    let payload = null;
    try {
      payload = await response.json();
    } catch {
      payload = null;
    }
    await supabase.auth.signOut();
    if (window.location.pathname !== "/login") {
      window.location.replace("/login");
    }
    const err = new Error(
      payload?.error?.message || "Your session has expired. Please sign in again."
    );
    err.status = 401;
    err.code = payload?.error?.code || "UNAUTHENTICATED";
    throw err;
  }

  return response;
}

export async function apiFetch(path, options = {}) {
  const response = await buildAuthorizedRequest(path, options);

  let payload = null;
  const contentType = response.headers.get("content-type") || "";
  if (contentType.includes("application/json")) {
    try {
      payload = await response.json();
    } catch {
      payload = null;
    }
  }

  if (!response.ok) {
    const err = new Error(
      payload?.error?.message || `Request failed with status ${response.status}.`
    );
    err.status = response.status;
    err.code = payload?.error?.code || "API_ERROR";
    err.details = payload?.error?.details || null;
    throw err;
  }

  return payload;
}

export async function apiStreamFetch(path, options = {}) {
  const response = await buildAuthorizedRequest(path, options);

  if (!response.ok) {
    let payload = null;
    try {
      payload = await response.json();
    } catch {
      payload = null;
    }
    const err = new Error(
      payload?.error?.message || `Request failed with status ${response.status}.`
    );
    err.status = response.status;
    err.code = payload?.error?.code || "API_ERROR";
    err.details = payload?.error?.details || null;
    throw err;
  }

  return response;
}
