import { t } from "../i18n";
import { confirmAction, showToast } from "../ui/Feedback";
import { regionLabel } from "../domain/regions";
import { canPlace, mapsUrl } from "../domain/place";
import { useEffect, useRef, useState } from "react";
import {
  ArrowSquareOut,
  CalendarBlank,
  CalendarPlus,
  Camera,
  Check,
  Export,
  PaperPlaneRight,
  DotsThree,
  Trash,
  MapPin,
  MapPinPlus,
  UsersThree,
  UserPlus,
} from "@phosphor-icons/react";
import { now } from "../domain/clock";
import { isOver } from "../domain/reports";
import { possessive } from "../domain/people";
import { problemOf } from "../domain/rules";
import { formatDateLong, formatTime } from "../domain/dates";
import type { ScoreResult } from "../domain/scoring";
import type { User } from "../domain/types";
import { leagueLabel } from "../ui/MatchCard";
import type { MatchInfo } from "../domain/world";
import { useAppData } from "../state/AppData";
import { useUi } from "../state/Ui";
import { Avatar } from "../ui/Avatar";
import { Button } from "../ui/Button";
import {
  ApplauseButton,
  ReportNotes,
  ReportStats,
} from "../ui/ReportBody";
import { ScoreBreakdown } from "../ui/ScoreBreakdown";
import { ReportMenu, type MenuTarget } from "../ui/ReportMenu";
import { Sheet } from "../ui/Sheet";
import { SportIcon } from "../ui/SportIcon";
import { Stamp } from "../ui/Stamp";
import { useCountUp } from "../ui/useCountUp";
import { phaseOf } from "../domain/matchday";
import { calendarRole } from "../domain/calendar";
import { RoleTag } from "../ui/Calendar";
import { saveToCalendar } from "../ui/calendarExport";
import { InviteAnswers, SentFaces } from "../ui/Invitations";
import { comingText } from "../domain/outgoing";
import {
  Gallery,
  joinableMeetup,
  Meetups,
  PhaseLine,
  TeamLink,
} from "./Matchday";

interface PersonRow {
  user: User;
  playing: boolean;
  status: string;
}

function people(info: MatchInfo, over: boolean): PersonRow[] {
  const rows: PersonRow[] = [];
  const seen = new Set<string>();
  const add = (user: User, playing: boolean, status: string) => {
    if (seen.has(user.id)) return;
    seen.add(user.id);
    rows.push({ user, playing, status });
  };
  for (const user of info.playing) {
    if (info.friendsPlaying.some((u) => u.id === user.id)) continue;
    const team = user.teamIds.includes(info.home.id) ? info.home : info.away;
    add(user, true, `${over ? "spielte" : "spielt"} bei ${team.name}`);
  }
  for (const user of info.friendsPlaying) {
    const team = user.teamIds.includes(info.home.id) ? info.home : info.away;
    add(user, true, `${over ? "spielte" : "spielt"} bei ${team.name}`);
  }
  for (const user of info.friendsCheckedIn)
    add(user, false, over ? "war dabei" : "ist eingecheckt");
  for (const user of info.friendsGoing) add(user, false, "geht hin");
  for (const { user, status } of info.invited)
    add(user, false, status === "declined" ? "kann nicht" : "eingeladen");
  return rows;
}

function unscoredText(score: ScoreResult): string | null {
  if (score.unscored === "ownMatch")
    return "Du spielst selbst. Eigene Spiele geben keine Punkte.";
  if (score.unscored === "dailyLimit")
    return "An diesem Tag sind schon drei Spiele gewertet. Dieses zählt für deine Sammlung, gibt aber keine Punkte.";
  return null;
}

function CheckedIn({
  info,
  score,
  fresh,
}: {
  info: MatchInfo;
  score: ScoreResult;
  fresh: boolean;
}) {
  const total = useCountUp(score.total, fresh);
  const ref = useRef<HTMLDivElement>(null);

  // Nach dem Einchecken das Ergebnis ins Bild holen
  useEffect(() => {
    if (!fresh) return;
    const reduced = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    ref.current?.scrollIntoView({
      block: "center",
      behavior: reduced ? "auto" : "smooth",
    });
  }, [fresh]);

  return (
    <>
      <div ref={ref} className="flex items-center gap-4">
        <Stamp
          venue={info.venue.name}
          city={info.venue.city}
          date={info.start}
          animate={fresh}
        />
        <div>
          <p
            className="t-numeral text-accent"
            aria-label={`${score.total} Punkte`}
          >
            +{total}
          </p>
          <p className="t-meta mt-1 text-ink-2">Punkte für dieses Spiel</p>
        </div>
      </div>
      {unscoredText(score) ? (
        <p className="t-meta mt-4 text-ink-2">{unscoredText(score)}</p>
      ) : (
        <div className="mt-4 border-t border-line">
          <ScoreBreakdown lines={score.lines} info={info} />
        </div>
      )}
    </>
  );
}

const COMMENT_MAX = 500;

/** Wer das Resultat erfasst hat, und eine Korrektur melden */
function ResultSource({ info }: { info: MatchInfo }) {
  const { world, flagResult } = useAppData();
  const [open, setOpen] = useState(false);
  const [home, setHome] = useState("");
  const [away, setAway] = useState("");
  const [sent, setSent] = useState(false);
  // Resultate vom Verband lassen sich nicht bestreiten, eingetragene schon
  if (!info.result || (info.resultStatus === "confirmed" && !info.match.resultBy)) return null;
  const by = info.resultBy;
  const mine = by?.id === world.me.id;
  const who = by ? (mine ? "von dir" : `von ${by.name}`) : "von jemand anderem";
  const field = (label: string, value: string, set: (v: string) => void) => (
    <input
      type="text"
      inputMode="numeric"
      pattern="[0-9]*"
      aria-label={label}
      value={value}
      onChange={(e) => set(e.target.value.replace(/\D/g, "").slice(0, 3))}
      className="t-title tabular h-12 w-16 rounded-md bg-surface text-center outline-none focus-visible:ring-2 focus-visible:ring-ink"
    />
  );
  return (
    <div className="mt-1">
      <p className="t-meta text-right text-ink-2">
        Erfasst {who}
        {info.resultStatus === "confirmed" ? ", bestätigt" : ""}
      </p>
      {info.myFlag || sent ? (
        <p role="status" className="t-meta mt-1 text-right text-ink-2">
          Du hast {info.myFlag?.home ?? home}:{info.myFlag?.away ?? away}{" "}
          gemeldet.
        </p>
      ) : open ? (
        <form
          className="mt-2 rounded-md border border-line p-3"
          onSubmit={async (e) => {
            e.preventDefault();
            if (home === "" || away === "") return;
            try {
              await flagResult(info.match.id, Number(home), Number(away));
              if (mine) showToast("Resultat korrigiert.");
              else setSent(true);
              setOpen(false);
            } catch {
              showToast("Das hat nicht geklappt. Prüfe die Verbindung und versuch es nochmals.");
            }
          }}
        >
          <p className="t-body-strong">Wie ging es aus?</p>
          <div className="mt-2 flex items-center gap-2">
            {field(`Tore ${info.home.name}`, home, setHome)}
            <span className="t-title">:</span>
            {field(`Tore ${info.away.name}`, away, setAway)}
            <Button
              type="submit"
              variant="primary"
              className="ml-auto w-auto!"
              disabled={home === "" || away === ""}
            >
              {mine ? "Korrigieren" : "Melden"}
            </Button>
          </div>
          <p className="t-meta mt-2 text-ink-2">
            {mine
              ? "Du hast es eingetragen, deine Korrektur gilt sofort."
              : "Melden zwei Personen dasselbe Resultat, wird es korrigiert."}
          </p>
        </form>
      ) : (
        <div className="flex justify-end">
          <button
            type="button"
            onClick={() => setOpen(true)}
            className="t-meta-strong flex h-11 items-center"
          >
            Resultat stimmt nicht?
          </button>
        </div>
      )}
    </div>
  );
}

/** Kommentare zum Spiel; eigene lassen sich löschen, fremde melden */
function Comments({ info }: { info: MatchInfo }) {
  const { world, addComment, deleteComment } = useAppData();
  const [body, setBody] = useState("");
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState("");
  const [menu, setMenu] = useState<MenuTarget | null>(null);
  const text = body.trim();
  return (
    <section>
      <h3 className="t-title mt-8">
        {info.comments.length
          ? `${info.comments.length} ${info.comments.length === 1 ? "Kommentar" : "Kommentare"}`
          : "Kommentare"}
      </h3>
      <ul className="mt-1">
        {info.comments.map((c) => {
          const mine = c.user.id === world.me.id;
          return (
            <li key={c.id} className="flex gap-3 py-2">
              <Avatar user={c.user} size={24} />
              <p className="t-body min-w-0 flex-1 break-words">
                <span className="t-body-strong">
                  {mine ? "Du" : c.user.name.split(" ")[0]}
                </span>{" "}
                {c.body}
              </p>
              {!mine && (
                <button
                  type="button"
                  aria-label={`Kommentar von ${c.user.name} melden oder blockieren`}
                  onClick={() => setMenu({ user: c.user, type: "comment", id: c.id })}
                  className="-my-2 grid size-11 shrink-0 place-items-center rounded-full text-ink-2 active:bg-surface"
                >
                  <DotsThree size={24} aria-hidden />
                </button>
              )}
              {mine && (
                <button
                  type="button"
                  aria-label="Kommentar löschen"
                  onClick={async () => {
                    if (await confirmAction({ title: "Kommentar löschen?", action: "Löschen" }))
                      void deleteComment(c.id);
                  }}
                  className="-my-2 grid size-11 shrink-0 place-items-center rounded-full text-ink-2 active:bg-surface"
                >
                  <Trash size={20} aria-hidden />
                </button>
              )}
            </li>
          );
        })}
      </ul>
      <form
        className="mt-2 flex items-end gap-2"
        onSubmit={async (e) => {
          e.preventDefault();
          if (!text) return;
          setBusy(true);
          setProblem("");
          try {
            await addComment(info.match.id, text);
            setBody("");
          } catch (error) {
            setProblem(problemOf(error, "Der Kommentar liess sich nicht senden. Versuch es nochmals."));
          }
          setBusy(false);
        }}
      >
        <textarea
          aria-label="Kommentar schreiben"
          value={body}
          maxLength={COMMENT_MAX}
          rows={1}
          placeholder="Kommentieren"
          onChange={(e) => setBody(e.target.value)}
          className="t-body min-h-11 flex-1 resize-none rounded-md bg-surface px-3 py-2.5 outline-none focus-visible:ring-2 focus-visible:ring-ink"
        />
        <button
          type="submit"
          aria-label="Senden"
          disabled={!text || busy}
          className="grid size-11 shrink-0 place-items-center rounded-full bg-accent text-paper active:bg-accent-pressed disabled:bg-line disabled:text-ink-3"
        >
          <PaperPlaneRight size={20} weight="fill" aria-hidden />
        </button>
      </form>
      {body.length > COMMENT_MAX - 50 && (
        <p className="t-meta tabular mt-1 text-right text-ink-2">
          {body.length} von {COMMENT_MAX}
        </p>
      )}
      {problem && (
        <p role="alert" className="t-meta mt-2 text-fan-text">
          {problem}
        </p>
      )}
      <ReportMenu target={menu} onClose={() => setMenu(null)} />
    </section>
  );
}

/** Wer bei meinem eigenen Spiel zuschaut: zugesagt, offen, abgesagt */
function FanOverview({ info }: { info: MatchInfo }) {
  const { world } = useAppData();
  const teammates = new Set(info.friendsPlaying.map((u) => u.id));
  const seen = new Set<string>();
  const coming: User[] = [];
  const add = (list: User[], user: User) => {
    if (seen.has(user.id) || teammates.has(user.id)) return;
    seen.add(user.id);
    list.push(user);
  };
  for (const u of info.friendsCheckedIn) add(coming, u);
  for (const u of info.friendsGoing) add(coming, u);
  for (const i of info.invited) if (i.status === "going") add(coming, i.user);
  const open: User[] = [];
  const declined: User[] = [];
  for (const i of info.invited) add(i.status === "declined" ? declined : open, i.user);
  const note = info.meetups.find((m) => m.mine === "organizer")?.note;
  const group = (title: string, users: User[], check: boolean) =>
    users.length > 0 && (
      <div className="mt-5">
        <h4 className="t-meta-strong text-ink-2">
          {title} ({users.length})
        </h4>
        <ul className="mt-2 flex flex-wrap gap-x-3 gap-y-3">
          {users.map((u) => (
            <li key={u.id} className="flex w-14 flex-col items-center">
              <span className={["relative", check ? "" : "opacity-50"].join(" ")}>
                <Avatar user={u} />
                {check && (
                  <span className="absolute -bottom-0.5 -right-0.5 grid size-4 place-items-center rounded-full bg-fan text-paper ring-2 ring-paper">
                    <Check size={10} weight="bold" aria-hidden />
                  </span>
                )}
              </span>
              <span className="t-caption mt-1 w-full truncate text-center text-ink-2">
                {u.name.split(" ")[0]}
              </span>
            </li>
          ))}
        </ul>
      </div>
    );
  return (
    <section className="mt-8">
      <h3 className="t-title">Deine Fans</h3>
      <div className="mt-3 flex items-baseline gap-3">
        <span className="t-numeral tabular text-fan-text">{coming.length}</span>
        <span className="t-body-strong">
          {coming.length === 1 ? "kommt schauen" : "kommen schauen"}
          {open.length > 0 && (
            <span className="t-meta block font-normal text-ink-2">
              {open.length} {open.length === 1 ? "Antwort" : "Antworten"} offen
            </span>
          )}
        </span>
      </div>
      {note && <p className="t-body mt-3 rounded-md bg-surface p-3">{note}</p>}
      {coming.length + open.length + declined.length === 0 ? (
        <p className="t-meta mt-3 text-ink-2">
          Noch niemand eingeladen. Lade Freunde ein, damit sie dich spielen sehen.
        </p>
      ) : (
        <>
          {group("Kommen", coming, true)}
          {group("Noch offen", open, false)}
          {group("Können nicht", declined, false)}
        </>
      )}
      {teammates.size > 0 && (
        <p className="t-meta mt-5 text-ink-2">
          Im Team dabei: {info.friendsPlaying.filter((u) => u.id !== world.me.id).map((u) => u.name.split(" ")[0]).join(", ")}
        </p>
      )}
    </section>
  );
}

function Content({
  info,
  justCheckedIn,
}: {
  info: MatchInfo;
  justCheckedIn: boolean;
}) {
  const { openPlaceVenue } = useUi();
  const { world, setApplause } = useAppData();
  const over = isOver(info, now());
  const everyone = people(info, over);
  const result = info.result;
  const role = calendarRole(info);
  // Meine eigene Abmachung als Fan; beim eigenen Spiel zeigt «Deine Fans» dasselbe
  const sent = info.ownMatch ? undefined : world.plans.find((p) => p.info.match.id === info.match.id && p.mine === "organizer");
  // Wen ich eingeladen habe, steht unter «Deine Einladung»; hier nur die übrigen Freunde
  const invitedIds = new Set(sent?.members.map((m) => m.user.id));
  const rows = everyone.filter((r) => !invitedIds.has(r.user.id));

  return (
    <div className="px-4 pb-8">
      {role && <RoleTag role={role} past={over} className="mb-2" />}
      <p className="t-meta flex items-center gap-2 text-ink-2">
        <SportIcon sport={info.sport} size={20} aria-hidden />
        {leagueLabel(info)}
      </p>
      <h2 className="t-display mt-2">
        <span className="flex items-baseline justify-between gap-4">
          <TeamLink team={info.home} />
          {result && <span className="tabular">{result.home}</span>}
        </span>
        <span className="flex items-baseline justify-between gap-4">
          <TeamLink team={info.away} />
          {result && <span className="tabular">{result.away}</span>}
        </span>
      </h2>
      {result?.note && (
        <p className="t-meta mt-1 text-right text-ink-2">{result.note}</p>
      )}
      <PhaseLine phase={phaseOf(info, now())} />
      <ResultSource info={info} />

      <dl className="mt-6 divide-y divide-line border-y border-line">
        <div className="flex min-h-14 items-center gap-3 py-2">
          <CalendarBlank
            size={24}
            className="shrink-0 text-ink-2"
            aria-hidden
          />
          <dt className="sr-only">Zeit</dt>
          <dd className="t-body flex-1">{formatDateLong(info.start)}</dd>
          <dd className="t-body-strong tabular">{formatTime(info.start)}</dd>
        </div>
        <div>
          <dt className="sr-only">Ort</dt>
          <dd>
            <a
              href={mapsUrl(info.venue)}
              target="_blank"
              rel="noopener noreferrer"
              className="flex min-h-14 items-center gap-3 py-2 active:bg-surface"
            >
              <MapPin size={24} className="shrink-0 text-ink-2" aria-hidden />
              <span className="min-w-0 flex-1">
                <span className="t-body block">{info.venue.name}</span>
                <span className="t-meta block text-ink-2">
                  {info.venue.approx ? "In Google Maps suchen" : `${info.venue.city}, ${regionLabel(info.venue)}`}
                </span>
              </span>
              <span className="t-meta-strong flex shrink-0 items-center gap-1 text-ink">
                Google Maps
                <ArrowSquareOut size={16} aria-hidden />
              </span>
            </a>
          </dd>
        </div>
        {canPlace(info.venue) && (
          <div>
            <dt className="sr-only">Standort</dt>
            <dd>
              <button
                type="button"
                onClick={() => openPlaceVenue(info.venue.id)}
                className="flex min-h-14 w-full items-center gap-3 py-2 text-left active:bg-surface"
              >
                <MapPinPlus size={24} className="shrink-0 text-ink-2" aria-hidden />
                <span className="min-w-0 flex-1">
                  <span className="t-body-strong block">Halle auf die Karte setzen</span>
                  <span className="t-meta block text-ink-2">Einmal gesetzt, gilt der Standort für alle</span>
                </span>
              </button>
            </dd>
          </div>
        )}
        {role && !over && (
          <div>
            <dt className="sr-only">Kalender</dt>
            <dd>
              <button
                type="button"
                onClick={() => saveToCalendar([{ info, role, past: false }], "spiel")}
                className="flex min-h-14 w-full items-center gap-3 py-2 text-left active:bg-surface"
              >
                <CalendarPlus size={24} className="shrink-0 text-ink-2" aria-hidden />
                <span className="t-body-strong flex-1">Im Handy-Kalender speichern</span>
              </button>
            </dd>
          </div>
        )}
      </dl>

      {!over && info.ownMatch ? (
        <FanOverview info={info} />
      ) : sent && !over && rows.length === 0 ? null : (
      <>
      <h3 className="t-title mt-8">Freunde</h3>
      {rows.length === 0 ? (
        <p className="t-meta mt-3 text-ink-2">
          {over
            ? "Von deinen Freunden war niemand dabei."
            : "Von deinen Freunden ist noch niemand dabei."}
        </p>
      ) : (
        <ul className="mt-1">
          {rows.map((row) => (
            <li
              key={row.user.id}
              className="flex min-h-14 items-center gap-3 py-2"
            >
              <Avatar user={row.user} playing={row.playing} />
              <span className="min-w-0 flex-1">
                <span className="t-body-strong block truncate">
                  {row.user.name}
                </span>
                <span className="t-meta block truncate text-ink-2">
                  {row.status}
                </span>
              </span>
            </li>
          ))}
        </ul>
      )}
      </>
      )}

      {!over && sent && (
        <section className="mt-8">
          <h3 className="t-title">Deine Einladung</h3>
          <p className="t-meta-strong mt-1">{comingText(sent)}</p>
          {sent.note && <p className="t-body mt-3 rounded-md bg-surface p-3">{sent.note}</p>}
          <div className="mt-4">
            <SentFaces plan={sent} />
          </div>
        </section>
      )}

      {!over && <Meetups info={info} hideMine={Boolean(sent)} />}

      {info.reports.length > 0 && (
        <>
          <h3 className="t-title mt-8">
            {info.reports.length === 1 ? "Post zum Spiel" : "Posts zum Spiel"}
          </h3>
          {info.reports.length === 1 && (
            <p className="t-meta mt-1 text-ink-2">
              {info.myReport ? "Von dir" : `Von ${info.reports[0].user.name}`},
              für {info.reports[0].team.name}
            </p>
          )}
          <div className="mt-4">
            <ReportStats info={info} me={world.me} />
          </div>
          <ReportNotes info={info} me={world.me} />
          <div className="mt-2">
            <ApplauseButton
              info={info}
              onToggle={(on) => setApplause(info.match.id, on)}
            />
          </div>
        </>
      )}

      <Gallery info={info} />

      {info.iCheckedIn && info.myScore ? (
        <>
          <h3 className="t-title mt-8">Eingecheckt</h3>
          <div className="mt-4">
            <CheckedIn info={info} score={info.myScore} fresh={justCheckedIn} />
          </div>
        </>
      ) : null}
      <Comments info={info} />
    </div>
  );
}

export function MatchDetail() {
  const { world, setGoing, joinMeetup } = useAppData();
  const { matchId, closeMatch, openReport, openShare, openPost, openPlan } =
    useUi();
  const current = matchId ? (world.matchById.get(matchId) ?? null) : null;

  // Inhalt bleibt während der Ausblendung stehen
  const [last, setLast] = useState<MatchInfo | null>(current);
  if (current && current !== last) setLast(current);
  const info = current ?? last;

  const [justCheckedIn] = useState<string | null>(null);

  if (!info) return null;
  const over = isOver(info, now());
  // Eigenes Resultat geht ab Anpfiff, z. B. gleich nach dem Abpfiff in der Garderobe
  const started = info.start.getTime() <= now().getTime();

  // Eine Einladung an mich, die noch auf Antwort wartet
  const invite = over
    ? null
    : world.plans.find((p) => p.info.match.id === info.match.id && p.mine === "open");

  let footer = null;
  if (invite && !info.ownMatch) {
    footer = <InviteAnswers plan={invite} />;
  } else if (started && info.ownMatch) {
    footer = info.myReport ? (
      <Button variant="secondary" onClick={() => openReport(info.match.id)}>
        Resultat bearbeiten
      </Button>
    ) : (
      <Button variant="primary" onClick={() => openReport(info.match.id)}>
        {info.result ? "Selbst posten" : "Resultat posten"}
      </Button>
    );
  } else if (!over && info.ownMatch) {
    footer = (
      <Button
        variant="primary"
        icon={<UserPlus size={20} aria-hidden />}
        onClick={() => openPlan(info.match.id)}
      >
        Einladen
      </Button>
    );
  } else if (!over && info.iCheckedIn) {
    footer = (
      <div className="flex gap-2">
        <Button
          variant="selected"
          aria-disabled
          className="cursor-default"
          icon={<Check size={20} weight="bold" aria-hidden />}
        >
          Eingecheckt
        </Button>
        <Button
          variant="primary"
          icon={<Camera size={20} aria-hidden />}
          onClick={() => openPost(info.match.id)}
        >
          Posten
        </Button>
      </div>
    );
  } else if (!over && joinableMeetup(info)) {
    // Einem bestehenden Treffpunkt beitreten geht vor selbst einladen
    const meetup = joinableMeetup(info)!;
    footer = (
      <div className="flex flex-col gap-2">
        <Button
          variant="primary"
          icon={<UsersThree size={20} aria-hidden />}
          onClick={() => joinMeetup(info.match.id, meetup.organizer.id)}
        >
          {t("match.joinMeetup", { name: possessive(meetup.organizer.name.split(" ")[0]) })}
        </Button>
        <Button variant="quiet" onClick={() => openPlan(info.match.id)}>
          Einladen
        </Button>
      </div>
    );
  } else if (!over && !info.ownMatch) {
    // Einchecken läuft über das Plus; hier geht es ums Planen
    footer = (
      <div className="flex gap-2">
        <Button
          variant={info.iGo ? "selected" : "secondary"}
          className="w-auto! shrink-0"
          aria-pressed={info.iGo}
          icon={
            info.iGo ? <Check size={20} weight="bold" aria-hidden /> : undefined
          }
          onClick={() => setGoing(info.match.id, !info.iGo)}
        >
          {info.iGo ? "Du kommst" : "Ich komme"}
        </Button>
        <Button
          variant="primary"
          className="min-w-0 flex-1"
          icon={<UserPlus size={20} aria-hidden />}
          onClick={() => openPlan(info.match.id)}
        >
          Einladen
        </Button>
      </div>
    );
  }

  return (
    <Sheet
      open={current !== null}
      onClose={closeMatch}
      label={`${info.home.name} gegen ${info.away.name}`}
      footer={footer}
      action={
        <button
          type="button"
          aria-label="Spiel teilen"
          onClick={() => openShare(info.match.id)}
          className="grid size-11 place-items-center rounded-full active:bg-surface"
        >
          <Export size={24} aria-hidden />
        </button>
      }
    >
      <Content
        key={info.match.id}
        info={info}
        justCheckedIn={justCheckedIn === info.match.id}
      />
    </Sheet>
  );
}
