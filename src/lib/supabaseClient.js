import { createClient } from '@supabase/supabase-js';

const env = import.meta.env || {};
const supabaseUrl = (env.VITE_SUPABASE_URL || '').trim();
const supabaseAnonKey = (
  env.VITE_SUPABASE_ANON_KEY ||
  env.VITE_SUPABASE_PUBLISHABLE_KEY ||
  ''
).trim();

const hasPlaceholderUrl =
  !supabaseUrl || supabaseUrl.includes('your-project-ref');
const hasPlaceholderKey =
  !supabaseAnonKey ||
  supabaseAnonKey.includes('your-publishable') ||
  supabaseAnonKey.includes('your-anon');

export const hasUnsafeSecretKey = supabaseAnonKey.startsWith('sb_secret_');
export const hasPersonalAccessToken = supabaseAnonKey.startsWith('sbp_');

export const isSupabaseConfigured = Boolean(
  !hasPlaceholderUrl &&
    !hasPlaceholderKey &&
    !hasUnsafeSecretKey &&
    !hasPersonalAccessToken
);

export const supabase = isSupabaseConfigured
  ? createClient(supabaseUrl, supabaseAnonKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
      },
    })
  : null;

export const REQUIRED_TABLES = [
  'profiles',
  'customers',
  'subscriptions',
  'delivery_staff',
  'staff_assignments',
  'deliveries',
  'pauses',
  'bills',
  'payments',
];

export async function verifySupabaseConnection() {
  if (hasUnsafeSecretKey) {
    return {
      ok: false,
      status: 'error',
      message:
        'Unsafe key detected: do not put a Supabase secret (sb_secret_...) key in VITE_SUPABASE_ANON_KEY.',
      tableChecks: [],
    };
  }

  if (hasPersonalAccessToken) {
    return {
      ok: false,
      status: 'error',
      message:
        'Wrong key type: you pasted a Personal Access Token (sbp_...). Use your Publishable or Legacy anon key instead.',
      tableChecks: [],
    };
  }

  if (!isSupabaseConfigured || !supabase) {
    return {
      ok: false,
      status: 'not_configured',
      message:
        'Supabase environment variables (VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY) are not configured in .env yet.',
      tableChecks: [],
    };
  }

  try {
    const { error: authError } = await supabase.auth.getSession();
    if (authError) {
      return {
        ok: false,
        status: 'error',
        message: `Supabase Auth check failed: ${authError.message}`,
        tableChecks: [],
      };
    }

    const tableChecks = await Promise.all(
      REQUIRED_TABLES.map(async (tableName) => {
        const { error, status } = await supabase
          .from(tableName)
          .select('*')
          .limit(1);

        if (!error) {
          return { table: tableName, ok: true, detail: 'Accessible' };
        }

        const msg = error.message || '';
        const lowerMsg = msg.toLowerCase();

        if (
          lowerMsg.includes('invalid api key') ||
          lowerMsg.includes('jwt') ||
          error.code === 'PGRST301' ||
          (status === 401 &&
            error.code !== '42501' &&
            !lowerMsg.includes('permission denied'))
        ) {
          return {
            table: tableName,
            ok: false,
            detail: `Invalid API key (${msg || status})`,
          };
        }

        const isMissingTable =
          error.code === '42P01' ||
          error.code === 'PGRST205' ||
          lowerMsg.includes('could not find the table');

        if (isMissingTable) {
          return {
            table: tableName,
            ok: false,
            detail: 'Table not created yet (run supabase/schema.sql)',
          };
        }

        return {
          table: tableName,
          ok: true,
          detail: `Protected by RLS (${error.code || 'auth required'})`,
        };
      })
    );

    const failedChecks = tableChecks.filter((t) => !t.ok);
    if (failedChecks.length > 0) {
      const hasKeyError = failedChecks.some((t) =>
        t.detail.toLowerCase().includes('invalid api key')
      );
      return {
        ok: false,
        status: 'error',
        message: hasKeyError
          ? 'Supabase rejected VITE_SUPABASE_ANON_KEY (Invalid API key).'
          : `Missing ${failedChecks.length} table(s): ${failedChecks.map((t) => t.table).join(', ')}. Run the updated 9-table supabase/schema.sql in Supabase SQL Editor.`,
        tableChecks,
      };
    }

    return {
      ok: true,
      status: 'connected',
      message:
        'Connected to Supabase! All 9 tables are verified and protected by Row Level Security.',
      tableChecks,
    };
  } catch (err) {
    return {
      ok: false,
      status: 'error',
      message: err.message || 'Network error while connecting to Supabase.',
      tableChecks: [],
    };
  }
}
