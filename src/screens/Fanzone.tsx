import { t } from "../i18n";
import {
  CalendarCheck,
  ListBullets,
  MapTrifold,
  NavigationArrow,
  UsersThree,
} from "@phosphor-icons/react";
import type { ReactNode } from "react";
import { createContext, useContext, useEffect, useMemo, useState } from "react";
import { now } from "../domain/clock";
import { addDays, dayKey, formatDayHeading, startOfDay } from "../domain/dates";
import { SPORT_LABEL, type Sport } from "../domain/types";
import type { MatchInfo } from "../domain/world";
import { metres } from "../domain/geo";
import { DateStrip } from "../ui/DateStrip";
import { useAppData } from "../state/AppData";
import { useUi } from "../state/Ui";
import { Chip } from "../ui/Chip";
import { MatchCard } from "../ui/MatchCard";
import { previewScore } from "../domain/world";
import { DayHeading } from "../ui/Screen";
import { SportIcon } from "../ui/SportIcon";
import { PlanCard } from "./Plan";

const SPORTS: Sport[] = ["unihockey", "fussball", "handball", "volleyball", "eishockey"];
const DAYS_AHEAD = 14;

export type Who = "meine" | "freunde" | "naehe";
/** Bei Freunden: alle, nur wo sie spielen, nur wo sie zuschauen */
export type Role = "alle" | "spielen" | "zuschauen";

/** Auswahl, die Liste und Karte teilen */
interface FanzoneFilter {
  who: Who;
  setWho(who: Who): void;
  role: Role;
  setRole(role: Role): void;
  sport: Sport | null;
  setSport(sport: Sport | null): void;
  day: string;
  setDay(day: string): void;
  days: Date[];
  today: Date;
}
const FilterContext = createContext<FanzoneFilter | null>(null);
export function useFanzoneFilter(): FanzoneFilter {
  return useContext(FilterContext)!;
}

/** Meine Spiele: mein Team spielt, ich spiele, gehe hin oder war dort */
export function mine(i: MatchInfo): boolean {
  return i.ownMatch || i.iGo || i.iPlay || i.iCheckedIn;
}

/** Freunde nach Rolle: spielen, zuschauen oder beides */
export function byRole(i: MatchInfo, role: Role): boolean {
  if (role === "spielen") return i.friendsPlaying.length + i.playing.filter((u) => !u.isMe).length > 0;
  if (role === "zuschauen") return i.friendsGoing.length + i.friendsCheckedIn.length > 0;
  return withFriends(i);
}

/** Spiele, bei denen Freunde spielen, hingehen oder dort sind */
export function withFriends(i: MatchInfo): boolean {
  return (
    i.iGo ||
    i.friendsPlaying.length +
      i.friendsGoing.length +
      i.friendsCheckedIn.length >
      0
  );
}

/** Oben in der Fanzone: wer, Sportart, und wo ein Tag gebraucht wird der Datumsstreifen */
function FilterBar({ showDays }: { showDays: boolean }) {
  const { world } = useAppData();
  const { who, setWho, role, setRole, sport, setSport, day, setDay, days } =
    useFanzoneFilter();
  const keys = new Set(days.map(dayKey));
  const marked = new Set(
    world.matches
      .filter(
        (i) =>
          keys.has(i.day) &&
          (who === "meine" ? mine(i) : withFriends(i)) &&
          (!sport || i.sport === sport),
      )
      .map((i) => i.day),
  );
  return (
    <div className="shrink-0 border-b border-line bg-paper pb-2">
      <div
        className="flex gap-2 px-4 pt-1"
        role="group"
        aria-label="Welche Spiele"
      >
        <Chip active={who === "meine"} onToggle={() => setWho("meine")}>
          <CalendarCheck size={20} aria-hidden className="-ml-1 mr-2" />
          {t("games.mine")}
        </Chip>
        <Chip active={who === "freunde"} onToggle={() => setWho("freunde")}>
          <UsersThree size={20} aria-hidden className="-ml-1 mr-2" />
          {t("games.friends")}
        </Chip>
        <Chip active={who === "naehe"} onToggle={() => setWho("naehe")}>
          <NavigationArrow size={20} aria-hidden className="-ml-1 mr-2" />
          {t("games.nearby")}
        </Chip>
      </div>
      {who === "freunde" && (
        <div
          className="mt-1 flex gap-2 px-4"
          role="group"
          aria-label="Freunde, die"
        >
          {(
            [
              ["alle", "Alle"],
              ["spielen", "spielen"],
              ["zuschauen", "schauen zu"],
            ] as const
          ).map(([key, label]) => (
            <Chip key={key} active={role === key} onToggle={() => setRole(key)}>
              {label}
            </Chip>
          ))}
        </div>
      )}
      <div
        className="no-scrollbar mt-1 flex gap-2 overflow-x-auto px-4"
        role="group"
        aria-label="Sportart"
      >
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
      {showDays && (
        <div className="mt-1">
          <DateStrip
            days={days}
            selected={day}
            marked={marked}
            onSelect={setDay}
          />
        </div>
      )}
    </div>
  );
}
const NEAR_KM = 30;
// Ohne Standort: Zürich HB
const FALLBACK = { lat: 47.378, lng: 8.54 };

/** Wo ich bin: echter Standort, sonst die Heimhalle meines Teams, sonst Zürich */
function useHere() {
  const { world } = useAppData();
  const home = world.myTeams
    .map((t) => world.venues.find((v) => v.id === t.venueId))
    .find(Boolean);
  const [here, setHere] = useState<{ lat: number; lng: number } | null>(null);
  useEffect(() => {
    navigator.geolocation?.getCurrentPosition(
      (p) => setHere({ lat: p.coords.latitude, lng: p.coords.longitude }),
      () => {},
      { maximumAge: 600_000, timeout: 8000 },
    );
  }, []);
  return here ?? home ?? FALLBACK;
}

/** Liste der Fanzone: oben wählen (Freunde oder Nähe, Sportart, Tag), darunter die Spiele */
export function FanzoneList() {
  const { world, setGoing } = useAppData();
  const { openMatch, openPlan } = useUi();
  const { who, role, sport, day, days, today } = useFanzoneFilter();
  const at = now();
  const here = useHere();
  const km = (info: MatchInfo) => metres(here, info.venue) / 1000;

  // Offene Einladungen stehen in Home; hier nur, was schon abgemacht ist
  const plans = world.plans.filter((p) => p.mine !== "declined" && p.mine !== "open");
  const keys = new Set(days.map(dayKey));
  const pool = world.matches.filter(
    (i) =>
      keys.has(i.day) &&
      (who === "meine" || !i.ownMatch) &&
      (!sport || i.sport === sport),
  );
  const isFriends = (i: MatchInfo) =>
    who === "meine" ? mine(i) : i.iGo || byRole(i, role);

  const nearList = pool
    .filter((i) => i.day === day && km(i) <= NEAR_KM)
    .sort((a, b) => a.start.getTime() - b.start.getTime());
  // Aufmacher: das lohnendste Spiel, Punkte plus Freunde, noch nicht vorbei
  const candidates = (
    who === "naehe" ? nearList : who === "freunde" ? pool.filter(isFriends) : []
  ).filter((i) => i.start > at);
  const worth = (i: MatchInfo) =>
    previewScore(world, i).total +
    10 * (i.friendsPlaying.length + i.friendsGoing.length);
  const hero = [...candidates].sort((a, b) => worth(b) - worth(a))[0];
  const card = (info: MatchInfo, aside?: string) => (
    <MatchCard
      key={info.match.id}
      world={world}
      info={info}
      aside={aside}
      onOpen={() => openMatch(info.match.id)}
    />
  );
  const friendGroups = useMemo(() => {
    const groups = new Map<string, MatchInfo[]>();
    for (const info of pool.filter(isFriends)) {
      groups.set(info.day, [...(groups.get(info.day) ?? []), info]);
    }
    return [...groups.values()];
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [world, sport, today, who, role]);

  return (
    <div className="no-scrollbar min-h-0 flex-1 overflow-y-auto">
      {hero && (
        <>
          <h2 className="t-title mt-4 px-4">Für dich</h2>
          <div className="mt-2">
            <MatchCard
              hero
              world={world}
              info={hero}
              onOpen={() => openMatch(hero.match.id)}
              onGo={() => setGoing(hero.match.id, !hero.iGo)}
              onPlan={() => openPlan(hero.match.id)}
            />
          </div>
        </>
      )}
      {who !== "naehe" ? (
        <>
          {who === "freunde" && plans.length > 0 && (
            <>
              <h2 className="t-title mt-4 px-4">Abgemacht</h2>
              {plans.map((plan) => (
                <PlanCard
                  key={`${plan.organizer.id}-${plan.info.match.id}`}
                  plan={plan}
                />
              ))}
            </>
          )}
          {friendGroups.length === 0 ? (
            <p className="t-meta mt-6 px-4 text-ink-2">
              {who === "meine"
                ? "In den nächsten 14 Tagen hast du nichts vor. Unter «Freunde» und «In der Nähe» findest du Spiele."
                : `In den nächsten 14 Tagen spielt niemand aus deiner Crew${sport ? ` ${SPORT_LABEL[sport]}` : ""}. Schau unter «In der Nähe».`}
            </p>
          ) : (
            friendGroups.map((list) => (
              <section key={list[0].day}>
                <DayHeading>
                  {formatDayHeading(list[0].start, today)}
                </DayHeading>
                {list.filter((i) => i !== hero).map((info) => card(info))}
              </section>
            ))
          )}
        </>
      ) : nearList.length === 0 ? (
        <p className="t-meta mt-6 px-4 text-ink-2">
          An diesem Tag ist im Umkreis von {NEAR_KM} km nichts angesetzt. Wähl
          einen anderen Tag oder eine andere Sportart.
        </p>
      ) : (
        <div className="mt-1">
          {nearList
            .filter((i) => i !== hero)
            .map((info) =>
              card(info, `${km(info) < 1 ? "<1" : Math.round(km(info))} km`),
            )}
        </div>
      )}
      <div className="h-8" />
    </div>
  );
}

/** Spiele: meine, die meiner Freunde und die in der Nähe. Liste oder Karte. */
const SHOW_WHO_EVENT = "sportwithme:spiele-who";

/** «Spiele» mit einem bestimmten Bereich öffnen, z. B. «Freunde» von Home aus */
export function showSpiele(who: Who) {
  window.dispatchEvent(new CustomEvent(SHOW_WHO_EVENT, { detail: who }));
  window.location.hash = "#/fanzone";
}

export function Fanzone({
  view,
  onView,
  map,
}: {
  view: "liste" | "karte";
  onView(view: "liste" | "karte"): void;
  map: ReactNode;
}) {
  const today = useMemo(() => startOfDay(now()), []);
  const days = useMemo(
    () => Array.from({ length: DAYS_AHEAD }, (_, i) => addDays(today, i)),
    [today],
  );
  const { world } = useAppData();
  const [who, setWho] = useState<Who>(() =>
    world.myTeams.length > 0 ? "meine" : "freunde",
  );
  // Von Home aus geöffnet: gleich die Spiele der Freunde
  useEffect(() => {
    const show = (e: Event) => setWho((e as CustomEvent<Who>).detail);
    window.addEventListener(SHOW_WHO_EVENT, show);
    return () => window.removeEventListener(SHOW_WHO_EVENT, show);
  }, []);
  const [role, setRole] = useState<Role>("alle");
  const [sport, setSport] = useState<Sport | null>(null);
  const [day, setDay] = useState(dayKey(today));
  return (
    <FilterContext.Provider
      value={{ who, setWho, role, setRole, sport, setSport, day, setDay, days, today }}
    >
      <div className="flex min-h-0 flex-1 flex-col">
        <header className="flex shrink-0 items-center justify-between gap-4 px-4 pb-2 pt-[max(16px,env(safe-area-inset-top))]">
          <h1 className="t-display">{t("games.title")}</h1>
          <div className="flex items-center gap-2">
            <div className="flex gap-2" role="group" aria-label="Ansicht">
              <Chip active={view === "liste"} onToggle={() => onView("liste")} label="Als Liste zeigen">
                <ListBullets size={20} aria-hidden className="-mx-1" />
              </Chip>
              <Chip active={view === "karte"} onToggle={() => onView("karte")} label="Auf der Karte zeigen">
                <MapTrifold size={20} aria-hidden className="-mx-1" />
              </Chip>
            </div>
          </div>
        </header>
        {/* Die Karte zeigt immer einen Tag; die Liste nur in der Nähe */}
        <FilterBar showDays={view === "karte" || who === "naehe"} />
        {/* Die Karte bleibt eingehängt, damit sie beim Wechsel nicht neu lädt */}
        <div
          className={
            view === "karte" ? "flex min-h-0 flex-1 flex-col" : "hidden"
          }
        >
          {map}
        </div>
        {view === "liste" && <FanzoneList />}
      </div>
    </FilterContext.Provider>
  );
}
