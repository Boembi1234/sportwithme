import { regionLabel } from "../domain/regions";
import { useEffect, useRef, useState } from "react";
import {
  CalendarBlank,
  Camera,
  Check,
  Export,
  MapPin,
  UsersThree,
} from "@phosphor-icons/react";
import { now } from "../domain/clock";
import { isOver } from "../domain/reports";
import { formatDateLong, formatTime } from "../domain/dates";
import type { ScoreResult } from "../domain/scoring";
import { SPORT_LABEL, type User } from "../domain/types";
import { previewScore, type MatchInfo } from "../domain/world";
import { useAppData } from "../state/AppData";
import { useUi } from "../state/Ui";
import { Avatar } from "../ui/Avatar";
import { Button } from "../ui/Button";
import {
  ApplauseButton,
  ReportNotes,
  ReportPhotos,
  ReportStats,
} from "../ui/ReportBody";
import { ScoreBreakdown } from "../ui/ScoreBreakdown";
import { Sheet } from "../ui/Sheet";
import { SportIcon } from "../ui/SportIcon";
import { Stamp } from "../ui/Stamp";
import { useCountUp } from "../ui/useCountUp";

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

function Content({
  info,
  justCheckedIn,
}: {
  info: MatchInfo;
  justCheckedIn: boolean;
}) {
  const { world, setApplause } = useAppData();
  const { openPlan } = useUi();
  const over = isOver(info, now());
  const rows = people(info, over);
  const preview = previewScore(world, info);
  const result = info.result;

  return (
    <div className="px-4 pb-8">
      <p className="t-meta flex items-center gap-2 text-ink-2">
        <SportIcon sport={info.sport} size={20} aria-hidden />
        {SPORT_LABEL[info.sport]}, {info.league.name}
      </p>
      <h2 className="t-display mt-2">
        <span className="flex items-baseline justify-between gap-4">
          <span className="text-balance">{info.home.name}</span>
          {result && <span className="tabular">{result.home}</span>}
        </span>
        <span className="flex items-baseline justify-between gap-4">
          <span className="text-balance">{info.away.name}</span>
          {result && <span className="tabular">{result.away}</span>}
        </span>
      </h2>
      {result?.note && (
        <p className="t-meta mt-1 text-right text-ink-2">{result.note}</p>
      )}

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
        <div className="flex min-h-14 items-center gap-3 py-2">
          <MapPin size={24} className="shrink-0 text-ink-2" aria-hidden />
          <dt className="sr-only">Ort</dt>
          <dd className="flex-1">
            <span className="t-body block">{info.venue.name}</span>
            <span className="t-meta block text-ink-2">
              {info.venue.city}, {regionLabel(info.venue)}
            </span>
          </dd>
        </div>
      </dl>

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
      {!over && info.ownMatch && (
        <Button className="mt-3" onClick={() => openPlan(info.match.id)}>
          {info.invited.length
            ? "Abmachung bearbeiten"
            : "Mit Freunden abmachen"}
        </Button>
      )}

      {info.reports.length > 0 && (
        <>
          <h3 className="t-title mt-8">
            {info.reports.length === 1 ? "Spielbericht" : "Spielberichte"}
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
          <div className="flex">
            <ReportPhotos info={info} me={world.me} />
          </div>
          <div className="mt-2">
            <ApplauseButton
              info={info}
              onToggle={(on) => setApplause(info.match.id, on)}
            />
          </div>
        </>
      )}

      {info.iCheckedIn && info.myScore ? (
        <>
          <h3 className="t-title mt-8">Eingecheckt</h3>
          <div className="mt-4">
            <CheckedIn info={info} score={info.myScore} fresh={justCheckedIn} />
          </div>
        </>
      ) : (
        !over && (
          <>
            <div className="mt-8 flex items-baseline justify-between">
              <h3 className="t-title">Mögliche Punkte</h3>
              {!preview.unscored && (
                <span className="t-title tabular">{preview.total}</span>
              )}
            </div>
            {unscoredText(preview) ? (
              <p className="t-meta mt-3 text-ink-2">{unscoredText(preview)}</p>
            ) : (
              <div className="mt-1">
                <ScoreBreakdown lines={preview.lines} info={info} />
              </div>
            )}
          </>
        )
      )}
    </div>
  );
}

export function MatchDetail() {
  const { world, setGoing } = useAppData();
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

  let footer = null;
  if (over && info.ownMatch) {
    footer = info.myReport ? (
      <Button variant="secondary" onClick={() => openReport(info.match.id)}>
        Spielbericht bearbeiten
      </Button>
    ) : (
      <Button variant="primary" onClick={() => openReport(info.match.id)}>
        Spielbericht schreiben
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
  } else if (!over && !info.ownMatch) {
    // Einchecken läuft über das Plus; hier geht es ums Planen
    footer = (
      <div className="flex gap-2">
        <Button
          variant={info.iGo ? "selected" : "secondary"}
          aria-pressed={info.iGo}
          icon={
            info.iGo ? <Check size={20} weight="bold" aria-hidden /> : undefined
          }
          onClick={() => setGoing(info.match.id, !info.iGo)}
        >
          Ich gehe hin
        </Button>
        <Button
          variant="primary"
          icon={<UsersThree size={20} aria-hidden />}
          onClick={() => openPlan(info.match.id)}
        >
          Abmachen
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
