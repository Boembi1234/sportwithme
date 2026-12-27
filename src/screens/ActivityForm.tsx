import { Camera, CaretRight, MagnifyingGlass, Plus, Trash } from '@phosphor-icons/react'
import { useRef, useState, type ReactNode } from 'react'
import { hasContent, NOTE_MAX, ownActivities, PLACE_MAX, recentPlaces, RESULT_MAX, resultExample, SPORT_MAX, sportChoices } from '../domain/activities'
import { now } from '../domain/clock'
import { addDays, dayKey } from '../domain/dates'
import { shrinkPhoto } from '../domain/photo'
import { problemOf } from '../domain/rules'
import type { ActivityKind } from '../domain/types'
import type { ActivityEntry } from '../domain/world'
import { useAppData } from '../state/AppData'
import { Button } from '../ui/Button'
import { Chip } from '../ui/Chip'
import { Field } from '../ui/Field'
import { SportGlyph } from '../ui/SportGlyph'

const KINDS: [ActivityKind, string][] = [
  ['training', 'Training'],
  ['competition', 'Wettkampf'],
]

/**
 * Eigener Eintrag in jeder Sportart: Sportart, dann Foto, Satz oder Resultat.
 * Liefert Titel, Inhalt und Fusszeile fürs Posten-Sheet.
 */
export function useActivityForm(existing: ActivityEntry | null, onDone: (fresh: boolean) => void): { title: string; body: ReactNode; footer: ReactNode } {
  const { world, saveActivity } = useAppData()
  const own = ownActivities(world)
  const today = dayKey(now())
  const yesterday = dayKey(addDays(now(), -1))
  // Die letzte Sportart ist vorgewählt; wer noch nie gepostet hat, wählt zuerst
  const [sport, setSport] = useState(existing?.sport ?? own[0]?.sport ?? '')
  const [picking, setPicking] = useState(!sport)
  const [query, setQuery] = useState('')
  const [kind, setKind] = useState<ActivityKind>(existing?.kind ?? 'training')
  const [photo, setPhoto] = useState(existing?.photo)
  const [note, setNote] = useState(existing?.note ?? '')
  const [result, setResult] = useState(existing?.result ?? '')
  const [day, setDay] = useState(existing ? dayKey(existing.day) : today)
  const [pickDay, setPickDay] = useState(day !== today && day !== yesterday)
  const [place, setPlace] = useState(existing?.place ?? '')
  const [withIds, setWithIds] = useState<string[]>(existing?.companions.map((u) => u.id) ?? [])
  const [saving, setSaving] = useState(false)
  const [problem, setProblem] = useState('')
  const file = useRef<HTMLInputElement>(null)

  if (picking) {
    const { mine, others, free } = sportChoices(world, query)
    const pick = (name: string) => {
      setSport(name)
      setPicking(false)
      setQuery('')
    }
    const row = (name: string, icon: ReactNode, label: ReactNode = name) => (
      <li key={name}>
        <button type="button" onClick={() => pick(name)} className="flex min-h-14 w-full items-center gap-3 border-b border-line text-left active:bg-surface">
          {icon}
          <span className="t-body-strong min-w-0 flex-1 truncate">{label}</span>
          <CaretRight size={20} aria-hidden className="shrink-0 text-ink-3" />
        </button>
      </li>
    )
    const glyph = (name: string) => row(name, <SportGlyph sport={name} size={24} aria-hidden className="shrink-0" />)
    return {
      title: 'Was hast du gemacht?',
      body: (
        <form
          onSubmit={(e) => {
            e.preventDefault()
            const first = free ?? mine[0] ?? others[0]
            if (query.trim() && first) pick(first)
          }}
        >
          <label className="relative mt-4 block">
            <span className="sr-only">Sportart suchen oder eintippen</span>
            <MagnifyingGlass size={20} aria-hidden className="absolute left-4 top-4 text-ink-2" />
            <input
              value={query}
              maxLength={SPORT_MAX}
              enterKeyHint="done"
              autoComplete="off"
              placeholder="Suchen oder eintippen"
              onChange={(e) => setQuery(e.target.value)}
              className="t-body block h-13 w-full rounded-md bg-surface pl-12 pr-4 text-ink outline-none placeholder:text-ink-2 focus:inset-ring-2 focus:inset-ring-ink"
            />
          </label>
          <ul className="mt-2">
            {free && row(free, <Plus size={24} aria-hidden className="shrink-0" />, `«${free}» verwenden`)}
            {mine.map(glyph)}
            {others.map(glyph)}
          </ul>
        </form>
      ),
      footer: null,
    }
  }

  const places = recentPlaces(world, sport).filter((p) => p !== place)
  // Mit wem ich zuletzt unterwegs war, steht vorne
  const usual = own.flatMap((a) => a.companions.map((u) => u.id))
  const rank = (id: string) => (usual.includes(id) ? usual.indexOf(id) : usual.length)
  const friends = world.friends.filter((u) => !u.viaTeam && !u.followed).sort((a, b) => rank(a.id) - rank(b.id) || a.name.localeCompare(b.name, 'de'))
  const ready = hasContent({ photo, note, result })

  async function save() {
    setSaving(true)
    setProblem('')
    const text = (value: string) => value.trim() || undefined
    try {
      await saveActivity({ id: existing?.id, sport, kind, day, result: text(result), note: text(note), photo, place: text(place), withIds })
      onDone(!existing)
    } catch (error) {
      setProblem(problemOf(error, 'Das liess sich nicht speichern. Prüfe die Verbindung und versuch es nochmals.'))
      setSaving(false)
    }
  }

  return {
    title: sport,
    body: (
      <>
        <button type="button" onClick={() => setPicking(true)} className="t-meta-strong flex h-11 items-center text-ink-2 underline underline-offset-4 active:opacity-60">
          Andere Sportart
        </button>
        <div className="mt-1 flex gap-2" role="group" aria-label="Art">
          {KINDS.map(([id, label]) => (
            <Chip key={id} active={kind === id} onToggle={() => setKind(id)}>
              {label}
            </Chip>
          ))}
        </div>

        <input
          ref={file}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={async (e) => {
            const chosen = e.target.files?.[0]
            e.target.value = ''
            if (!chosen) return
            try {
              setPhoto(await shrinkPhoto(chosen))
              setProblem('')
            } catch {
              setProblem('Dieses Bild lässt sich nicht lesen. Wähle ein anderes Foto.')
            }
          }}
        />
        {photo ? (
          <>
            <img src={photo} alt="Dein Foto" className="-mx-4 mt-4 block aspect-[4/3] w-[calc(100%+32px)] max-w-none bg-surface object-cover" />
            <div className="mt-3 flex gap-2">
              <Button icon={<Camera size={20} aria-hidden />} onClick={() => file.current?.click()}>
                Anderes Foto
              </Button>
              <Button icon={<Trash size={20} aria-hidden />} onClick={() => setPhoto(undefined)}>
                Entfernen
              </Button>
            </div>
          </>
        ) : (
          <button type="button" onClick={() => file.current?.click()} className="-mx-4 mt-4 flex h-32 w-[calc(100%+32px)] flex-col items-center justify-center gap-2 bg-surface active:bg-line">
            <Camera size={32} aria-hidden />
            <span className="t-body-strong">Foto wählen</span>
          </button>
        )}

        <div className="mt-6 flex items-baseline justify-between">
          <h3 id="activity-note" className="t-body-strong">
            Ein Satz dazu
          </h3>
          <span className="t-meta tabular text-ink-2">
            {note.length} von {NOTE_MAX}
          </span>
        </div>
        <textarea
          aria-labelledby="activity-note"
          value={note}
          maxLength={NOTE_MAX}
          rows={2}
          placeholder="Wie war es?"
          onChange={(e) => setNote(e.target.value)}
          className="t-body mt-2 block w-full resize-none rounded-md bg-surface px-4 py-3 outline-none focus-visible:ring-2 focus-visible:ring-ink"
        />
        <Field label="Resultat" maxLength={RESULT_MAX} autoComplete="off" placeholder={`z. B. ${resultExample(sport)}`} value={result} onChange={(e) => setResult(e.target.value)} />
        <p className="t-meta mt-3 text-ink-2">Foto, Satz oder Resultat: Eines davon genügt.</p>

        <h3 className="t-body-strong mt-6">Wann</h3>
        <div className="mt-2 flex flex-wrap gap-2" role="group" aria-label="Wann">
          {(
            [
              [today, 'Heute'],
              [yesterday, 'Gestern'],
            ] as const
          ).map(([key, label]) => (
            <Chip
              key={key}
              active={!pickDay && day === key}
              onToggle={() => {
                setPickDay(false)
                setDay(key)
              }}
            >
              {label}
            </Chip>
          ))}
          <Chip active={pickDay} onToggle={() => setPickDay(true)}>
            Anderes Datum
          </Chip>
        </div>
        {pickDay && <Field label="Datum" type="date" min="1950-01-01" max={today} value={day} onChange={(e) => setDay(e.target.value || today)} />}

        <Field label="Ort (freiwillig)" maxLength={PLACE_MAX} autoComplete="off" placeholder="z. B. Uetliberg" value={place} onChange={(e) => setPlace(e.target.value)} />
        {places.length > 0 && !place && (
          <div className="no-scrollbar -mx-4 mt-2 flex gap-2 overflow-x-auto px-4 py-1">
            {places.map((p) => (
              <Chip key={p} active={false} onToggle={() => setPlace(p)}>
                {p}
              </Chip>
            ))}
          </div>
        )}

        {friends.length > 0 && (
          <>
            <h3 className="t-body-strong mt-6">Mit wem</h3>
            <div className="no-scrollbar -mx-4 mt-2 flex gap-2 overflow-x-auto px-4 py-1" role="group" aria-label="Mit wem">
              {friends.map((u) => {
                const on = withIds.includes(u.id)
                return (
                  <Chip key={u.id} active={on} onToggle={() => setWithIds(on ? withIds.filter((id) => id !== u.id) : [...withIds, u.id])}>
                    {u.name}
                  </Chip>
                )
              })}
            </div>
          </>
        )}
        <p className="t-meta mt-6 text-ink-2">Freunde sehen alles. Wer nur im selben Team ist oder dir folgt, sieht Sportart und Resultat.</p>
        {problem && (
          <p role="alert" className="t-meta mt-3 text-fan-text">
            {problem}
          </p>
        )}
      </>
    ),
    footer: (
      <Button variant="primary" disabled={!ready || saving} onClick={() => void save()}>
        {saving ? 'Wird gespeichert …' : existing ? 'Speichern' : 'Posten'}
      </Button>
    ),
  }
}
