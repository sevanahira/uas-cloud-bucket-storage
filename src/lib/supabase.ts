import { createClient, SupabaseClient } from '@supabase/supabase-js';
import { SupabaseConnectionStatus } from '../types/storage';

/**
 * Fallback publishable key default sesuai spesifikasi proyek apabila
 * variabel lingkungan VITE_SUPABASE_ANON_KEY belum disetel.
 */
export const DEFAULT_SUPABASE_PUBLISHABLE_KEY =
  'sb_publishable_5Iy1QG7gEbvZLEhb4fKwYg_4AA-OcWX';

/**
 * Placeholder URL yang jelas apabila VITE_SUPABASE_URL belum diisi di .env.
 */
export const PLACEHOLDER_SUPABASE_URL = 'https://your-project-id.supabase.co';

const RUNTIME_URL_STORAGE_KEY = 'edubucket_runtime_supabase_url';
const RUNTIME_KEY_STORAGE_KEY = 'edubucket_runtime_supabase_key';

function isValidHttpUrl(value: string): boolean {
  try {
    const parsed = new URL(value);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function isPlaceholderUrl(url: string): boolean {
  const trimmed = url.trim();
  return (
    !trimmed ||
    trimmed === PLACEHOLDER_SUPABASE_URL ||
    trimmed.includes('your-project-id') ||
    !isValidHttpUrl(trimmed)
  );
}

/**
 * Membaca konfigurasi Supabase aktif dengan urutan prioritas:
 * 1. Override runtime dari localStorage (jika user mengisinya lewat panel konfigurasi)
 * 2. Environment variable Vite (VITE_SUPABASE_URL & VITE_SUPABASE_ANON_KEY)
 * 3. Placeholder URL & fallback publishable key default
 */
export function getSupabaseConfig(): {
  url: string;
  anonKey: string;
  status: SupabaseConnectionStatus;
} {
  const envUrl = (import.meta.env.VITE_SUPABASE_URL as string | undefined)?.trim() ?? '';
  const envKey = (import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined)?.trim() ?? '';

  let runtimeUrl = '';
  let runtimeKey = '';
  if (typeof window !== 'undefined') {
    runtimeUrl = window.localStorage.getItem(RUNTIME_URL_STORAGE_KEY)?.trim() ?? '';
    runtimeKey = window.localStorage.getItem(RUNTIME_KEY_STORAGE_KEY)?.trim() ?? '';
  }

  let effectiveUrl = PLACEHOLDER_SUPABASE_URL;
  let urlSource: SupabaseConnectionStatus['urlSource'] = 'placeholder';

  if (runtimeUrl && !isPlaceholderUrl(runtimeUrl)) {
    effectiveUrl = runtimeUrl;
    urlSource = 'runtime';
  } else if (envUrl && !isPlaceholderUrl(envUrl)) {
    effectiveUrl = envUrl;
    urlSource = 'env';
  }

  const effectiveKey =
    runtimeKey || envKey || DEFAULT_SUPABASE_PUBLISHABLE_KEY;

  const usingFallbackKey = !runtimeKey && !envKey;

  return {
    url: effectiveUrl,
    anonKey: effectiveKey,
    status: {
      isConfigured: urlSource !== 'placeholder',
      urlSource,
      supabaseUrl: effectiveUrl,
      usingFallbackKey,
    },
  };
}

let cachedClient: SupabaseClient | null = null;
let cachedSignature = '';

/**
 * Mengembalikan instance SupabaseClient yang terhubung ke proyek aktif.
 * Klien akan dibuat ulang secara otomatis jika URL/key runtime diperbarui.
 */
export function getSupabaseClient(): SupabaseClient {
  const { url, anonKey } = getSupabaseConfig();
  const signature = `${url}::${anonKey}`;

  if (!cachedClient || cachedSignature !== signature) {
    cachedClient = createClient(url, anonKey, {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
      },
    });
    cachedSignature = signature;
  }

  return cachedClient;
}

/**
 * Menyimpan override URL/Key Supabase di browser (berguna saat mencoba di preview
 * atau lokal tanpa perlu me-restart server Vite terlebih dahulu).
 */
export function saveRuntimeSupabaseConfig(url: string, anonKey?: string): void {
  if (typeof window === 'undefined') return;
  const trimmedUrl = url.trim().replace(/\/+$/, '');
  if (trimmedUrl) {
    window.localStorage.setItem(RUNTIME_URL_STORAGE_KEY, trimmedUrl);
  } else {
    window.localStorage.removeItem(RUNTIME_URL_STORAGE_KEY);
  }

  const trimmedKey = anonKey?.trim() ?? '';
  if (trimmedKey) {
    window.localStorage.setItem(RUNTIME_KEY_STORAGE_KEY, trimmedKey);
  } else {
    window.localStorage.removeItem(RUNTIME_KEY_STORAGE_KEY);
  }

  cachedClient = null;
  cachedSignature = '';
}

export function clearRuntimeSupabaseConfig(): void {
  if (typeof window === 'undefined') return;
  window.localStorage.removeItem(RUNTIME_URL_STORAGE_KEY);
  window.localStorage.removeItem(RUNTIME_KEY_STORAGE_KEY);
  cachedClient = null;
  cachedSignature = '';
}
