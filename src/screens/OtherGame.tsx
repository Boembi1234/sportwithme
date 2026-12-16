import { useState } from "react";
import { REPORT_STATS } from "../domain/reports";
import { SPORT_LABEL, type MatchKind, type Sport, type Venue } from "../domain/types";
import { useAppData } from "../state/AppData";
import { Button } from "../ui/Button";
import { Chip } from "../ui/Chip";
import { Field } from "../ui/Field";

const KINDS: [MatchKind, string][] = [
  ["friendly", "Freundschaftsspiel"],
  ["cup", "Cup"],
  ["tournament", "Turnier"],
  ["pickup", "Plauschspiel"],
];

function today(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

/** Spiel ausserhalb des Spielplans erfassen, danach den Bericht schreiben */
export function OtherGame({ onCreated }: { onCreated(matchId: string): void }) {
  const { world, createMatch, createVenue } = useAppData();
  const sportOf = (teamId: string): Sport =>
    world.leagues.find(
      (l) => l.id === world.teams.find((t) => t.id === teamId)?.leagueId,
    )?.sport ?? "unihockey";
  const sports = [...new Set(world.myTeams.map((t) => sportOf(t.id)))].filter(
    (s) => REPORT_STATS[s],
  );
  const [sport, setSport] = useState<Sport | null>(sports[0] ?? null);
  const teams = world.myTeams.filter((t) => sportOf(t.id) === sport);
  const [teamId, setTeamId] = useState<string | null>(teams[0]?.id ?? null);
  const [opponent, setOpponent] = useState("");
  const [date, setDate] = useState(today());
  const [time, setTime] = useState("");
  const [venueText, setVenueText] = useState("");
  const [venue, setVenue] = useState<Venue | null>(null);
  const [home, setHome] = useState(true);
  const [kind, setKind] = useState<MatchKind>("friendly");
  const [saving, setSaving] = useState(false);
  const [problem, setProblem] = useState("");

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
    teamId && opponent.trim().length > 1 && date && (venue || q.length >= 2);

  async function save() {
    if (!teamId) return;
    setSaving(true);
    setProblem("");
    try {
      let venueId = venue?.id;
      if (!venueId) {
        // Freier Ort: Lage und Kanton der Heimhalle übernehmen
        const team = world.teams.find((t) => t.id === teamId);
        const base =
          world.venues.find((v) => v.id === team?.venueId) ?? world.venues[0];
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
      const start = new Date(`${date}T${time || "12:00"}`).toISOString();
      const id = await createMatch({
        teamId,
        opponent: opponent.trim(),
        start,
        venueId,
        kind,
        home,
      });
      onCreated(id);
    } catch {
      setProblem("Das Spiel liess sich nicht speichern. Versuch es nochmals.");
      setSaving(false);
    }
  }

  if (world.myTeams.length === 0)
    return (
      <p className="t-body mt-2">
        Füge zuerst dein Team hinzu, dann kannst du auch Spiele ausserhalb des
        Spielplans posten.
      </p>
    );

  return (
    <>
      <p className="t-meta mt-1 text-ink-2">
        Ein Spiel, das nicht im Spielplan steht.
      </p>
      {sports.length > 1 && (
        <div className="no-scrollbar -mx-4 mt-4 flex gap-2 overflow-x-auto px-4">
          {sports.map((s) => (
            <Chip
              key={s}
              active={sport === s}
              onToggle={() => {
                setSport(s);
                setTeamId(
                  world.myTeams.find((t) => sportOf(t.id) === s)?.id ?? null,
                );
              }}
            >
              {SPORT_LABEL[s]}
            </Chip>
          ))}
        </div>
      )}
      {teams.length > 1 && (
        <>
          <p className="t-meta mt-4 text-ink-2">Mein Team</p>
          <div className="no-scrollbar -mx-4 mt-1 flex gap-2 overflow-x-auto px-4">
            {teams.map((t) => (
              <Chip
                key={t.id}
                active={teamId === t.id}
                onToggle={() => setTeamId(t.id)}
              >
                {[t.name, t.label].filter(Boolean).join(" ")}
              </Chip>
            ))}
          </div>
        </>
      )}
      <Field
        label="Gegner"
        placeholder="z. B. UHC Waldkirch"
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
        placeholder="Halle suchen oder Ort eingeben"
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
      <p className="t-meta mt-4 text-ink-2">Art des Spiels</p>
      <div className="mt-1 flex flex-wrap gap-2">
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
        {saving ? "Wird gespeichert …" : "Weiter zum Resultat"}
      </Button>
      {problem && (
        <p role="alert" className="t-meta mt-2 text-accent-pressed">
          {problem}
        </p>
      )}
    </>
  );
}
