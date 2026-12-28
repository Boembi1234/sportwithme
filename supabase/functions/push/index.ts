// Läuft als Supabase-Funktion «push». Gebaut wird sie mit
// «npm run functions» zu einer einzelnen Datei in dist-functions/.
import { handle } from './handler'

declare const Deno: { env: { get(name: string): string | undefined }; serve(handler: (request: Request) => Promise<Response>): void }

/** Den Schlüssel stellt Supabase der Funktion bereit, je nach Projekt unter einem der beiden Namen */
const secret = () => Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? (JSON.parse(Deno.env.get('SUPABASE_SECRET_KEYS') ?? '{}') as Record<string, string>).default ?? ''

Deno.serve((request) =>
  handle(request, {
    url: Deno.env.get('SUPABASE_URL')!,
    key: secret(),
    site: 'https://sportwithme.netlify.app',
  }),
)
