import { t } from "../i18n";
import {
  CalendarCheck,
  Ticket,
  ListBullets,
  MapTrifold,
  NavigationArrow,
  UsersThree,
} from "@phosphor-icons/react";
import type { ReactNode, RefObject } from "react";
import { createContext, useContext, useEffect, useMemo, useRef, useState } from "react";
import { now } from "../domain/clock";
import { addDays, dayKey, formatDayHeading, startOfDay } from "../domain/dates";
import { SPORT_LABEL, type Sport } from "../domain/types";
import type { MatchInfo } from "../domain/world";
import { metres } from "../domain/geo";
import { DateStrip } from "../ui/DateStrip";
import { useAppData } from "../state/AppData";
import { useUi } from "../state/Ui";
import { Chip } from "../ui/Chip";
import { GameRow, HeroGame, SelectChip } from "../ui/GameRow";
import { previewScore } from "../domain/world";
import { DayHeading } from "../ui/Screen";
import { SportIcon } from "../ui/SportIcon";
import { PlanCard } from "./Plan";

const SPORTS: Sport[] = ["unihockey", "fussball", "handball", "volleyball", "eishockey"];
const DAYS_AHEAD = 14;

export type Who = "geplant" | "meine" | "freunde" | "naehe";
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
/** Spiele, zu denen ich zugesagt habe: als Fan oder angesagt als Spieler */
export function planned(i: MatchInfo): boolean {
  return i.iGo || i.iPlay;
}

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

/** Spiele in den nächsten Tagen, wie sie die aktuelle Auswahl zeigt (ohne Sportart) */
function shown(i: MatchInfo, who: Who, role: Role): boolean {
  if (who === "geplant") return planned(i);
  if (who === "meine") return mine(i);
  if (who === "freunde") return !i.ownMatch && (i.iGo || byRole(i, role));
  return !i.ownMatch;
}

const WHO_ICON: Record<Who, ReactNode> = {
  geplant: <Ticket size={18} aria-hidden />,
  meine: <CalendarCheck size={18} aria-hidden />,
  freunde: <UsersThree size={18} aria-hidden />,
  naehe: <NavigationArrow size={18} aria-hidden />,
};

/** Eine Zeile Auswahl (wer, Sportart, Rolle), darunter die Tage mit Punkten */
function FilterBar({ onDay }: { onDay(day: string): void }) {
  const { world } = useAppData();
  const { who, setWho, role, setRole, sport, setSport, day, days } =
    useFanzoneFilter();
  const keys = new Set(days.map(dayKey));
  const upcoming = world.matches.filter(
    (i) => keys.has(i.day) && (who === "naehe" || shown(i, who, role)),
  );
  // Nur Sportarten anbieten, die in der Auswahl vorkommen
  const sports = SPORTS.filter(
    (s) => s === sport || upcoming.some((i) => i.sport === s),
  );
  const marked = new Set(
    upcoming.filter((i) => !sport || i.sport === sport).map((i) => i.day),
  );
  return (
    <div className="shrink-0 border-b border-line bg-paper pb-1">
      <div className="flex gap-2 px-4 pt-1">
        <SelectChip<Who>
          label="Welche Spiele"
          value={who}
          active
          onChange={setWho}
          options={[
            { value: "geplant", label: "Geplant", icon: WHO_ICON.geplant },
            { value: "meine", label: t("games.mine"), icon: WHO_ICON.meine },
            { value: "freunde", label: t("games.friends"), icon: WHO_ICON.freunde },
            { value: "naehe", label: t("games.nearby"), icon: WHO_ICON.naehe },
          ]}
        />
        <SelectChip<Sport | "alle">
          label="Sportart"
          value={sport ?? "alle"}
          active={sport !== null}
          onChange={(v) => setSport(v === "alle" ? null : v)}
          options={[
            { value: "alle", label: "Alle Sportarten", short: "Sportart" },
            ...sports.map((s) => ({
              value: s,
              label: SPORT_LABEL[s],
              icon: <SportIcon sport={s} size={18} aria-hidden />,
            })),
          ]}
        />
        {who === "freunde" && (
          <SelectChip<Role>
            label="Freunde, die"
            value={role}
            active={role !== "alle"}
            onChange={setRole}
            options={[
              { value: "alle", label: "Spielen und schauen zu", short: "Rolle" },
              { value: "spielen", label: "Spielen" },
              { value: "zuschauen", label: "Schauen zu" },
            ]}
          />
        )}
      </div>
      <div className="mt-1">
        <DateStrip days={days} selected={day} marked={marked} onSelect={onDay} />
      </div>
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

/** Liste: oben «Für dich», dann die Spiele nach Tag. In der Nähe: nur der gewählte Tag. */
export function FanzoneList({ scrollRef }: { scrollRef: RefObject<HTMLDivElement | null> }) {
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
    (i) => keys.has(i.day) && (!sport || i.sport === sport) && shown(i, who, role),
  );

  const nearList = pool
    .filter((i) => i.day === day && !i.venue.approx && km(i) <= NEAR_KM)
    .sort((a, b) => a.start.getTime() - b.start.getTime());
  // Aufmacher: das lohnendste Spiel, Punkte plus Freunde, noch nicht vorbei
  const candidates = (
    who === "naehe" ? nearList : who === "freunde" ? pool : []
  ).filter((i) => i.start > at);
  const worth = (i: MatchInfo) =>
    previewScore(world, i).total +
    10 * (i.friendsPlaying.length + i.friendsGoing.length);
  const hero = [...candidates].sort((a, b) => worth(b) - worth(a))[0];
  const row = (info: MatchInfo, aside?: string) => (
    <GameRow
      key={info.match.id}
      info={info}
      aside={aside}
      onOpen={() => openMatch(info.match.id)}
    />
  );
  // Nach Tag gruppiert; der Aufmacher steht nur oben, leere Tage fallen weg
  const groups = new Map<string, MatchInfo[]>();
  for (const info of pool) {
    if (info === hero) continue;
    groups.set(info.day, [...(groups.get(info.day) ?? []), info]);
  }
  const friendGroups = [...groups.values()];

  return (
    <div ref={scrollRef} className="no-scrollbar relative min-h-0 flex-1 overflow-y-auto">
      {hero && (
        <HeroGame
          info={hero}
          today={today}
          onOpen={() => openMatch(hero.match.id)}
          onGo={() => setGoing(hero.match.id, !hero.iGo)}
          onPlan={() => openPlan(hero.match.id)}
        />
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
          {friendGroups.length === 0 && !hero ? (
            <p className="t-meta mt-6 px-4 text-ink-2">
              {who === "geplant"
                ? "Du hast noch kein Spiel geplant. Tippe bei einem Spiel auf «Ich komme», dann steht es hier."
                : who === "meine"
                ? "In den nächsten 14 Tagen hast du nichts vor. Unter «Freunde» und «In der Nähe» findest du Spiele."
                : `In den nächsten 14 Tagen spielt niemand aus deiner Crew${sport ? ` ${SPORT_LABEL[sport]}` : ""}. Schau unter «In der Nähe».`}
            </p>
          ) : (
            friendGroups.map((list) => (
              <section key={list[0].day} data-day={list[0].day}>
                <DayHeading>
                  {formatDayHeading(list[0].start, today)}
                </DayHeading>
                {list.map((info) => row(info))}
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
              row(info, `${km(info) < 1 ? "<1" : Math.round(km(info))} km`),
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
  const listRef = useRef<HTMLDivElement>(null);
  // Beim Öffnen und bei neuem Filter: auf den nächsten Tag mit Spielen springen
  const firstDay = useMemo(() => {
    const keys = days.map(dayKey);
    const withGames = new Set(
      world.matches
        .filter((i) => (who === "naehe" ? !i.ownMatch : shown(i, who, role)) && (!sport || i.sport === sport))
        .map((i) => i.day),
    );
    return keys.find((k) => withGames.has(k)) ?? keys[0];
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [who, role, sport, days]);
  useEffect(() => setDay(firstDay), [firstDay]);
  // In der Liste springt ein Tag zum ersten Spiel ab diesem Tag; Karte und Nähe zeigen nur den Tag
  const pickDay = (key: string) => {
    setDay(key);
    if (view !== "liste" || who === "naehe") return;
    const list = listRef.current;
    const target = [...(list?.querySelectorAll<HTMLElement>("[data-day]") ?? [])].find(
      (el) => (el.dataset.day ?? "") >= key,
    );
    if (list && target) list.scrollTo({ top: target.offsetTop, behavior: "smooth" });
  };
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
        <FilterBar onDay={pickDay} />
        {/* Die Karte bleibt eingehängt, damit sie beim Wechsel nicht neu lädt */}
        <div
          className={
            view === "karte" ? "flex min-h-0 flex-1 flex-col" : "hidden"
          }
        >
          {map}
        </div>
        {view === "liste" && <FanzoneList scrollRef={listRef} />}
      </div>
    </FilterContext.Provider>
  );
}
