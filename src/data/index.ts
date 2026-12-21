import { LocalDataSource } from './local'
import { RemoteDataSource } from './remote'
import type { DataSource } from './source'
import { supabase } from './supabase'

/**
 * Ohne Anmeldung zeigt die App die Demo mit Beispielfreunden aus lokalen
 * Daten. Mit Konto kommen die Daten aus Supabase. Die Auswahl fällt einmal
 * beim Start; An- und Abmelden laden die App neu.
 */
export let dataSource: DataSource = new LocalDataSource()

/** Angemeldete Person, sonst `null` (Demo) */
export let account: { id: string; email: string } | null = null

/** Fragt den Server, ob das gespeicherte Konto noch existiert; ohne Verbindung gilt es als vorhanden */
async function accountExists(): Promise<boolean> {
  const { data, error } = await supabase.auth.getUser()
  if (error) return !('status' in error && [401, 403, 404].includes(error.status as number))
  return Boolean(data.user)
}

export async function initDataSource() {
  try {
    const { data } = await supabase.auth.getSession()
    if (data.session && !(await accountExists())) {
      // Konto wurde gelöscht: auf diesem Gerät abmelden, statt mit leerem Profil abzustürzen
      await supabase.auth.signOut({ scope: 'local' })
      return
    }
    if (data.session) {
      account = { id: data.session.user.id, email: data.session.user.email ?? '' }
      dataSource = new RemoteDataSource(supabase, data.session.user.id)
    }
  } catch {
    // Keine Verbindung: Die Demo bleibt nutzbar
  }
}

export type { DataSource } from './source'
