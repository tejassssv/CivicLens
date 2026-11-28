import { createClient } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

if (!supabaseUrl || !supabaseAnonKey) {
  throw new Error('Missing VITE_SUPABASE_URL or VITE_SUPABASE_ANON_KEY in frontend/.env');
}

/** @type {import('@supabase/supabase-js').SupabaseClient<import('../types/database.types.ts').Database>} */
export const supabase = createClient(supabaseUrl, supabaseAnonKey);
