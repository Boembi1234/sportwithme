import { ListBullets, MapTrifold } from "@phosphor-icons/react";
import type { ReactNode } from "react";
import { useMemo, useState } from "react";
import { now } from "../domain/clock";
import { addDays, dayKey, formatDayHeading, startOfDay } from "../domain/dates";
import { SPORT_LABEL, type Sport } from "../domain/types";
import type { MatchInfo } from "../domain/world";
import { useAppData } from "../state/AppData";
import { useUi } from "../state/Ui";
import { Chip } from "../ui/Chip";
import { ProfileButton } from "../ui/ProfileButton";
import { MatchRow } from "../ui/MatchRow";
import { DayHeading } from "../ui/Screen";
import { SportIcon } from "../ui/SportIcon";
import { PlanCard } from "./Plan";

const SPORTS: Sport[] = ["unihockey", "fussball", "handball", "volleyball"];
const DAYS_AHEAD = 14;
const CREW_SHOWN = 5;
const FRESH_SHOWN = 4;

/** Liste der Fanzone: vorgemerkt, mit der Crew, neu für dich, dann alles nach Tagen */
export function FanzoneList() {
  const { world } = useAppData();
  const { openMatch } = useUi();
  const [sport, setSport] = useState<Sport | null>(null);
  const today = useMemo(() => startOfDay(now()), []);

  const upcoming = useMemo(() => {
    const keys = new Set(
      Array.from({ length: DAYS_AHEAD }, (_, i) => dayKey(addDays(today, i))),
    );
    return world.matches.filter((i) => keys.has(i.day));
  }, [world, today]);

  // Fanzone heisst zuschauen: eigene Spiele stehen im Tab Team
  const inPlans = new Set(
    world.plans
      .filter((p) => p.mine !== "declined")
      .map((p) => p.info.match.id),
  );
  const planned = upcoming.filter(
    (i) => (i.iGo || i.iCheckedIn) && !i.ownMatch && !inPlans.has(i.match.id),
  );
  const withCrew = upcoming
    .filter(
      (i) =>
        !planned.includes(i) &&
        !i.ownMatch &&
        i.friendsPlaying.length + i.friendsGoing.length > 0,
    )
    .slice(0, CREW_SHOWN);
  const fresh = upcoming
    .filter(
      (i) =>
        !planned.includes(i) && !withCrew.includes(i) && !i.ownMatch && i.isNew,
    )
    .slice(0, FRESH_SHOWN);
  const days = useMemo(() => {
    const groups = new Map<string, MatchInfo[]>();
    for (const info of upcoming) {
      if (sport && info.sport !== sport) continue;
      const list = groups.get(info.day) ?? [];
      list.push(info);
      groups.set(info.day, list);
    }
    return [...groups.values()];
  }, [upcoming, sport]);

  return (
    <div className="no-scrollbar min-h-0 flex-1 overflow-y-auto">
      {world.plans.filter((p) => p.mine !== "declined").length > 0 && (
        <>
          <h2 className="t-title mt-4 px-4">Abgemacht</h2>
          {world.plans
            .filter((p) => p.mine !== "declined")
            .map((plan) => (
              <PlanCard
                key={`${plan.organizer.id}-${plan.info.match.id}`}
                plan={plan}
              />
            ))}
        </>
      )}

      <h2 className="t-title mt-8 px-4">Vorgemerkt</h2>
      {planned.length === 0 ? (
        <p className="t-meta mt-1 px-4 text-ink-2">
          Noch nichts vorgemerkt. Öffne ein Spiel und tippe auf «Ich gehe hin».
        </p>
      ) : (
        <div className="mt-1">
          {planned.map((info) => (
            <MatchRow
              key={info.match.id}
              info={info}
              showDate
              detailed
              onSelect={() => openMatch(info.match.id)}
            />
          ))}
        </div>
      )}

      {withCrew.length > 0 && (
        <>
          <h2 className="t-title mt-8 px-4">Mit deiner Crew</h2>
          {withCrew.map((info) => (
            <MatchRow
              key={info.match.id}
              info={info}
              showDate
              detailed
              onSelect={() => openMatch(info.match.id)}
            />
          ))}
        </>
      )}

      {fresh.length > 0 && (
        <>
          <h2 className="t-title mt-8 px-4">Neu für dich</h2>
          <p className="t-meta px-4 text-ink-2">
            Eine Halle, Liga, ein Kanton oder eine Sportart, die dir noch fehlt.
          </p>
          {fresh.map((info) => (
            <MatchRow
              key={info.match.id}
              info={info}
              showDate
              bonuses
              onSelect={() => openMatch(info.match.id)}
            />
          ))}
        </>
      )}

      <h2 className="t-title mt-8 px-4">Alle Spiele, nächste 14 Tage</h2>
      <div className="no-scrollbar mt-3 flex gap-2 overflow-x-auto px-4 py-1">
        <Chip active={sport === null} onToggle={() => setSport(null)}>
          Alle
        </Chip>
        {SPORTS.map((s) => (
          <Chip
            key={s}
            active={sport === s}
            onToggle={() => setSport(sport === s ? null : s)}
          >
            <SportIcon sport={s} size={20} aria-hidden className="-ml-1 mr-2" />
            {SPORT_LABEL[s]}
          </Chip>
        ))}
      </div>

      {days.length === 0 && (
        <p className="t-meta mt-6 px-4 text-ink-2">
          In den nächsten 14 Tagen ist in dieser Sportart nichts angesetzt.
        </p>
      )}
      {days.map((list) => (
        <section key={list[0].day}>
          <DayHeading>{formatDayHeading(list[0].start, today)}</DayHeading>
          {list.map((info) => (
            <MatchRow
              key={info.match.id}
              info={info}
              onSelect={() => openMatch(info.match.id)}
            />
          ))}
        </section>
      ))}
      <div className="h-8" />
    </div>
  );
}

/** Zuschauen: was läuft, wo, mit wem. Liste oder Karte. */
export function Fanzone({
  view,
  onView,
  map,
}: {
  view: "liste" | "karte";
  onView(view: "liste" | "karte"): void;
  map: ReactNode;
}) {
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <header className="flex shrink-0 items-center justify-between gap-4 px-4 pb-2 pt-[max(16px,env(safe-area-inset-top))]">
        <h1 className="t-display">Fanzone</h1>
        <div className="flex items-center gap-2">
          <div className="flex gap-2" role="group" aria-label="Ansicht">
            <Chip active={view === "liste"} onToggle={() => onView("liste")}>
              <ListBullets size={20} aria-label="Liste" className="-mx-1" />
            </Chip>
            <Chip active={view === "karte"} onToggle={() => onView("karte")}>
              <MapTrifold size={20} aria-label="Karte" className="-mx-1" />
            </Chip>
          </div>
          <ProfileButton />
        </div>
      </header>
      {/* Die Karte bleibt eingehängt, damit sie beim Wechsel nicht neu lädt */}
      <div
        className={view === "karte" ? "flex min-h-0 flex-1 flex-col" : "hidden"}
      >
        {map}
      </div>
      {view === "liste" && <FanzoneList />}
    </div>
  );
}
