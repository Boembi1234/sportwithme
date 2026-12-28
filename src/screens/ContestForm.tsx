import { Camera, CaretRight, MagnifyingGlass, Plus, Trash } from '@phosphor-icons/react'
import { useRef, useState, type ReactNode } from 'react'
import { EVENT_MAX, NOTE_MAX, ownContests, recentEvents, RESULT_MAX, resultExample, SPORT_MAX, sportChoices, upcomingEvents } from '../domain/contests'
import { now } from '../domain/clock'
import { addDays, dayKey } from '../domain/dates'
import { shrinkPhoto } from '../domain/photo'
import { problemOf } from '../domain/rules'
import type { ContestEntry } from '../domain/world'
import { useAppData } from '../state/AppData'
import { Button } from '../ui/Button'
import { Chip } from '../ui/Chip'
import { Field } from '../ui/Field'
import { SportGlyph } from '../ui/SportGlyph'

/**
 * Eigener Wettkampf in jeder Sportart: welcher Wettkampf, welches Resultat, dazu
 * Foto und Satz. Ohne Wettkampf kein Beitrag, Trainings gehören nicht in die App.
 * Mit `plan` wird er erst angekündigt: Tag und Startzeit statt Resultat und Foto.
 * Liefert Titel, Inhalt und Fusszeile fürs Posten-Sheet.
 */
export function useContestForm(existing: ContestEntry | null, plan: boolean, preset: string | undefined, onDone: (result: string | undefined) => void): { title: string; body: ReactNode; footer: ReactNode } {
  const { world, saveContest } = useAppData()
  const own = ownContests(world)
  const today = dayKey(now())
  const yesterday = dayKey(addDays(now(), -1))
  const tomorrow = dayKey(addDays(now(), 1))
  // Die letzte Sportart ist vorgewählt; wer noch nie gepostet hat, wählt zuerst
  const planned = world.announced.filter((c) => c.user.id === world.me.id)
  const [sport, setSport] = useState(existing?.sport ?? own[0]?.sport ?? planned[0]?.sport ?? '')
  const [picking, setPicking] = useState(!sport)
  const [query, setQuery] = useState('')
  const [event, setEvent] = useState(existing?.event ?? '')
  const [photo, setPhoto] = useState(existing?.photo)
  const [note, setNote] = useState(existing?.note ?? '')
  const [result, setResult] = useState(existing?.result || preset || '')
  const [chosenDay, setDay] = useState(existing ? dayKey(existing.day) : today)
  // Ein Resultat gibt es erst am Tag selbst, eine Ankündigung nicht für gestern
  const day = plan ? (chosenDay < today ? today : chosenDay) : chosenDay > today ? today : chosenDay
  const near = plan ? tomorrow : yesterday
  const [pickDay, setPickDay] = useState(day !== today && day !== near)
  const [time, setTime] = useState(existing?.start ?? '')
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
      title: 'Welche Sportart?',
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
          <p className="t-meta mt-3 text-ink-2">Nur Wettkämpfe, keine Trainings. Ein Spiel mit deinem Team kommt über «Spiel posten».</p>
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

  const events = existing || event ? [] : plan ? upcomingEvents(world, sport, now()) : recentEvents(world, sport, now())
  // Mit wem ich zuletzt unterwegs war, steht vorne
  const usual = own.flatMap((a) => a.companions.map((u) => u.id))
  const rank = (id: string) => (usual.includes(id) ? usual.indexOf(id) : usual.length)
  const friends = world.friends.filter((u) => !u.viaTeam && !u.followed).sort((a, b) => rank(a.id) - rank(b.id) || a.name.localeCompare(b.name, 'de'))
  const ready = event.trim().length >= 2 && (plan || result.trim() !== '')

  async function save() {
    setSaving(true)
    setProblem('')
    try {
      await saveContest({
        id: existing?.id,
        sport,
        event: event.trim(),
        day,
        start: time || undefined,
        ...(plan ? { withIds: [] } : { result: result.trim(), note: note.trim() || undefined, photo, withIds }),
      })
      onDone(plan ? undefined : result.trim())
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
        <Field label="Wettkampf" maxLength={EVENT_MAX} autoComplete="off" placeholder="Name des Anlasses" value={event} onChange={(e) => setEvent(e.target.value)} />
        {events.length > 0 && (
          <div className="no-scrollbar -mx-4 mt-2 flex gap-2 overflow-x-auto px-4 py-1" role="group" aria-label="Wettkämpfe deiner Freunde">
            {events.map((c) => (
              <Chip
                key={c.id}
                active={false}
                onToggle={() => {
                  const key = dayKey(c.day)
                  setEvent(c.event)
                  setDay(key)
                  setTime(plan ? (c.start ?? '') : '')
                  setPickDay(key !== today && key !== near)
                }}
              >
                {c.event}
              </Chip>
            ))}
          </div>
        )}
        {!plan && <Field label="Dein Resultat" maxLength={RESULT_MAX} autoComplete="off" placeholder={`z. B. ${resultExample(sport)}`} value={result} onChange={(e) => setResult(e.target.value)} />}

        <h3 className="t-body-strong mt-6">Wann</h3>
        <div className="mt-2 flex flex-wrap gap-2" role="group" aria-label="Wann">
          {(
            [
              [today, 'Heute'],
              plan ? [tomorrow, 'Morgen'] : [yesterday, 'Gestern'],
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
        {pickDay && <Field label="Datum" type="date" min={plan ? today : '1950-01-01'} max={plan ? dayKey(addDays(now(), 365)) : today} value={day} onChange={(e) => setDay(e.target.value || today)} />}
        {plan ? (
          <>
            <Field label="Startzeit, freiwillig" type="time" value={time} onChange={(e) => setTime(e.target.value)} />
            <p className="t-meta mt-6 text-ink-2">Deine Freunde sehen den Wettkampf auf Home und können dich anfeuern. Wer nur im selben Team ist oder dir folgt, sieht ihn auch.</p>
          </>
        ) : (
          <>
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
              <h3 id="contest-note" className="t-body-strong">
                Ein Satz dazu
              </h3>
              <span className="t-meta tabular text-ink-2">
                {note.length} von {NOTE_MAX}
              </span>
            </div>
            <textarea
              aria-labelledby="contest-note"
              value={note}
              maxLength={NOTE_MAX}
              rows={2}
              placeholder="Wie war es?"
              onChange={(e) => setNote(e.target.value)}
              className="t-body mt-2 block w-full resize-none rounded-md bg-surface px-4 py-3 outline-none focus-visible:ring-2 focus-visible:ring-ink"
            />
            {friends.length > 0 && (
              <>
                <h3 className="t-body-strong mt-6">Wer war auch dabei?</h3>
                <div className="no-scrollbar -mx-4 mt-2 flex gap-2 overflow-x-auto px-4 py-1" role="group" aria-label="Wer war auch dabei?">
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
            <p className="t-meta mt-6 text-ink-2">Freunde sehen alles. Wer nur im selben Team ist oder dir folgt, sieht Wettkampf und Resultat.</p>
          </>
        )}
        {problem && (
          <p role="alert" className="t-meta mt-3 text-fan-text">
            {problem}
          </p>
        )}
      </>
    ),
    footer: (
      <Button variant="primary" disabled={!ready || saving} onClick={() => void save()}>
        {saving ? 'Wird gespeichert …' : plan ? (existing ? 'Speichern' : 'Ankündigen') : existing?.result ? 'Speichern' : 'Posten'}
      </Button>
    ),
  }
}
