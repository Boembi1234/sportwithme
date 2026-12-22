/** Satz des Wortfilters in der Datenbank (supabase/moderation.sql) */
export const RULE_TEXT = 'Dieser Text verstösst gegen unsere Regeln. Schreib ihn bitte anders.'

export const breaksRules = (error: unknown) => error instanceof Error && error.message.includes(RULE_TEXT)

/** Grund für die Person: der Wortfilter sagt, was zu tun ist, sonst gilt der eigene Satz */
export const problemOf = (error: unknown, fallback: string) => (breaksRules(error) ? RULE_TEXT : fallback)
