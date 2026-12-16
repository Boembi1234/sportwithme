import { useState } from "react";
import { now } from "../domain/clock";
import { REPORT_STATS } from "../domain/reports";
import { SPORT_LABEL, type MatchKind, type Sport, type Venue } from "../domain/types";
import { useAppData } from "../state/AppData";
import { Button } from "../ui/Button";
import { Chip } from "../ui/Chip";
import { Field } from "../ui/Field";
import { SportIcon } from "../ui/SportIcon";

const KINDS: [MatchKind, string][] = [
  ["pickup", "Plauschspiel"],
  ["friendly", "Freundschaftsspiel"],
  ["league", "Liga"],
  ["cup", "Cup"],
  ["tournament", "Turnier"],
];

const SPORTS = (Object.keys(SPORT_LABEL) as Sport[]).filter((s) => REPORT_STATS[s]);
const OTHER = "andere";

function pad(n: number) {
  return String(n).padStart(2, "0");
}
function isoDay(d: Date): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/**
 * Ein Spiel selbst erfassen, das in keinem Spielplan steht: für mein Team oder
 * einmalig für ein anderes (Plausch beim Freund, Firmenliga). Vorher erfasst
 * erscheint es bei «Meine Spiele»; im Nachhinein geht es gleich zum Resultat.
 */
export function OtherGame({ onCreated }: { onCreated(matchId: string, upcoming: boolean): void }) {
  const { world, createMatch, createVenue } = useAppData();
  const sportOf = (teamId: string): Sport =>
    world.leagues.find(
      (l) => l.id === world.teams.find((t) => t.id === teamId)?.leagueId,
    )?.sport ?? "unihockey";
  const mine = world.myTeams.filter((t) => REPORT_STATS[sportOf(t.id)]);
  const [teamId, setTeamId] = useState<string>(mine[0]?.id ?? OTHER);
  const other = teamId === OTHER;
  const [sport, setSport] = useState<Sport>(mine[0] ? sportOf(mine[0].id) : "fussball");
  const [teamName, setTeamName] = useState("");
  const [opponent, setOpponent] = useState("");
  const [date, setDate] = useState(isoDay(now()));
  const [time, setTime] = useState("");
  const [venueText, setVenueText] = useState("");
  const [venue, setVenue] = useState<Venue | null>(null);
  const [home, setHome] = useState(true);
  const [kind, setKind] = useState<MatchKind>("pickup");
  const [saving, setSaving] = useState(false);
  const [problem, setProblem] = useState("");

  const start = new Date(`${date}T${time || "12:00"}`);
  const upcoming = start.getTime() > now().getTime();

  const q = venueText.trim().toLowerCase();
  const suggestions =
    q.length >= 2 && !venue
      ? world.venues
          .filter(
            (v) =>
              v.name.toLowerCase().includes(q) ||
              v.city.toLowerCase().includes(q),
          )
          .slice(0, 5)
      : [];
  const ready =
    (other ? teamName.trim().length > 1 : true) &&
    opponent.trim().length > 1 &&
    date &&
    (venue || q.length >= 2);

  async function save() {
    setSaving(true);
    setProblem("");
    try {
      let venueId = venue?.id;
      if (!venueId) {
        // Freier Ort: Lage und Kanton der Heimhalle übernehmen, sonst Zürich
        const team = other ? undefined : world.teams.find((t) => t.id === teamId);
        const base =
          world.venues.find((v) => v.id === team?.venueId) ??
          world.venues.find((v) => v.id === world.myTeams[0]?.venueId);
        const created = await createVenue({
          name: venueText.trim(),
          city: base?.city ?? "",
          canton: base?.canton ?? "ZH",
          kind: base?.kind ?? "halle",
          lat: base?.lat ?? 47.37,
          lng: base?.lng ?? 8.54,
        });
        venueId = created.id;
      }
      const id = await createMatch({
        ...(other
          ? { newTeam: { name: teamName.trim(), sport } }
          : { teamId }),
        opponent: opponent.trim(),
        start: start.toISOString(),
        venueId,
        kind,
        home,
      });
      onCreated(id, upcoming);
    } catch {
      setProblem("Das Spiel liess sich nicht speichern. Versuch es nochmals.");
      setSaving(false);
    }
  }

  return (
    <>
      <p className="t-meta mt-1 text-ink-2">
        Ein Spiel, das in keinem Spielplan steht. Vorher erfasst, kannst du
        Freunde einladen; im Nachhinein postest du gleich das Resultat.
      </p>

      <p className="t-body-strong mt-6">Für wen spielst du?</p>
      <div className="mt-2 flex flex-wrap gap-2">
        {mine.map((t) => (
          <Chip
            key={t.id}
            active={teamId === t.id}
            onToggle={() => {
              setTeamId(t.id);
              setSport(sportOf(t.id));
            }}
          >
            <SportIcon sport={sportOf(t.id)} size={18} aria-hidden className="-ml-1 mr-2" />
            {[t.name, t.label].filter(Boolean).join(" ")}
          </Chip>
        ))}
        <Chip active={other} onToggle={() => setTeamId(OTHER)}>
          Anderes Team
        </Chip>
      </div>

      {other && (
        <>
          <div className="no-scrollbar -mx-4 mt-4 flex gap-2 overflow-x-auto px-4">
            {SPORTS.map((s) => (
              <Chip key={s} active={sport === s} onToggle={() => setSport(s)}>
                <SportIcon sport={s} size={18} aria-hidden className="-ml-1 mr-2" />
                {SPORT_LABEL[s]}
              </Chip>
            ))}
          </div>
          <Field
            label="Dein Team"
            placeholder="z. B. Firmenliga Team Bühler oder FC Seen Senioren"
            value={teamName}
            onChange={(e) => setTeamName(e.target.value)}
          />
        </>
      )}

      <Field
        label="Gegner"
        placeholder="z. B. Team Migros Wil"
        value={opponent}
        onChange={(e) => setOpponent(e.target.value)}
      />
      <div className="flex gap-3">
        <div className="flex-1">
          <Field
            label="Datum"
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
          />
        </div>
        <div className="w-32">
          <Field
            label="Zeit (optional)"
            type="time"
            value={time}
            onChange={(e) => setTime(e.target.value)}
          />
        </div>
      </div>
      <Field
        label="Ort"
        placeholder="Halle oder Platz suchen, oder frei eingeben"
        value={venue ? `${venue.name}, ${venue.city}` : venueText}
        onChange={(e) => {
          setVenue(null);
          setVenueText(e.target.value);
        }}
      />
      {suggestions.length > 0 && (
        <ul className="mt-1 border-y border-line">
          {suggestions.map((v) => (
            <li key={v.id}>
              <button
                type="button"
                onClick={() => setVenue(v)}
                className="flex min-h-11 w-full flex-col justify-center py-1 text-left active:bg-surface"
              >
                <span className="t-body">{v.name}</span>
                <span className="t-meta text-ink-2">{v.city}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
      <div className="mt-4 flex gap-2">
        <Chip active={home} onToggle={() => setHome(true)}>
          Heimspiel
        </Chip>
        <Chip active={!home} onToggle={() => setHome(false)}>
          Auswärts
        </Chip>
      </div>
      <p className="t-body-strong mt-6">Art des Spiels</p>
      <div className="mt-2 flex flex-wrap gap-2">
        {KINDS.map(([id, label]) => (
          <Chip key={id} active={kind === id} onToggle={() => setKind(id)}>
            {label}
          </Chip>
        ))}
      </div>
      <Button
        variant="primary"
        className="mt-6"
        disabled={!ready || saving}
        onClick={save}
      >
        {saving
          ? "Wird gespeichert …"
          : upcoming
            ? "Spiel eintragen"
            : "Weiter zum Resultat"}
      </Button>
      {problem && (
        <p role="alert" className="t-meta mt-2 text-accent-pressed">
          {problem}
        </p>
      )}
    </>
  );
}
