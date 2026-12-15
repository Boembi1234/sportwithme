import { createClient, type SupabaseClient } from '@supabase/supabase-js'

// Öffentliche Werte: Sie stehen ohnehin im ausgelieferten Code der App.
// Was jemand lesen und schreiben darf, regeln die Zugriffsregeln in der Datenbank.
const URL = import.meta.env.VITE_SUPABASE_URL ?? 'https://hkbvawepjbmgpghdtaro.supabase.co'
const KEY = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY ?? 'sb_publishable_OEpcFOKTA4XGtFkCdgmblw_VKTtnmA7'

export const supabase: SupabaseClient = createClient(URL, KEY)
