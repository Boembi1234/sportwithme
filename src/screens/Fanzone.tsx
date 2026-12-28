import { t } from "../i18n";
import {
  CalendarDots,
  CaretRight,
  ListBullets,
  MapTrifold,
  NavigationArrow,
  UsersThree,
} from "@phosphor-icons/react";
import type { ReactNode, RefObject } from "react";
import { createContext, useContext, useEffect, useMemo, useRef, useState } from "react";
import { calendarEntries, calendarRole, shiftMonth, type CalendarEntry, type CalendarRole } from "../domain/calendar";
import { now } from "../domain/clock";
import { addDays, dayKey, formatDayHeading, startOfDay } from "../domain/dates";
import { SPORT_LABEL, type Sport } from "../domain/types";
import type { ContestEntry, MatchInfo } from "../domain/world";
import { metres } from "../domain/geo";
import { DateStrip } from "../ui/DateStrip";
import { useAppData } from "../state/AppData";
import { useUi } from "../state/Ui";
import { Chip } from "../ui/Chip";
import { Art, ArtGlyph } from "../ui/Art";
import { GameRow, HeroGame, SelectChip } from "../ui/GameRow";
import { previewScore } from "../domain/world";
import { DayHeading } from "../ui/Screen";
import { SportIcon } from "../ui/SportIcon";
import { PlanCard } from "./Plan";
import { CalendarRow, ContestRow, MonthGrid, ROLE_TONE } from "../ui/Calendar";
import { saveToCalendar } from "../ui/calendarExport";
import { CalendarFeedSheet } from "../ui/CalendarFeedSheet";
import { account } from "../data";
import { plural } from "../domain/player";

const SPORTS: Sport[] = ["unihockey", "fussball", "handball", "volleyball", "eishockey", "basketball"];
const DAYS_AHEAD = 14;

export type Who = "kalender" | "freunde" | "naehe";
/** Im Kalender: alles, nur wo ich spiele, nur wo ich zuschaue */
export type CalRole = "alle" | CalendarRole;
/** Bei Freunden: alle, nur wo sie spielen, nur wo sie zuschauen */
export type Role = "alle" | "spielen" | "zuschauen";

/** Auswahl, die Liste und Karte teilen */
interface FanzoneFilter {
  who: Who;
  setWho(who: Who): void;
  role: Role;
  setRole(role: Role): void;
  calRole: CalRole;
  setCalRole(role: CalRole): void;
  month: Date;
  setMonth(month: Date): void;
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

/** Im Kalender: ich spiele oder schaue zu, je nach Auswahl */
export function inCalendar(i: MatchInfo, calRole: CalRole): boolean {
  const r = calendarRole(i);
  return r !== null && (calRole === "alle" || r === calRole);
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
function shown(i: MatchInfo, who: Who, role: Role, calRole: CalRole = "alle"): boolean {
  if (who === "kalender") return inCalendar(i, calRole);
  if (who === "freunde") return !i.ownMatch && (i.iGo || byRole(i, role));
  return !i.ownMatch;
}

const WHO_ICON: Record<Who, ReactNode> = {
  kalender: <CalendarDots size={18} aria-hidden />,
  freunde: <UsersThree size={18} aria-hidden />,
  naehe: <NavigationArrow size={18} aria-hidden />,
};

/** Eine Zeile Auswahl (wer, Sportart, Rolle), darunter die Tage mit Punkten */
function FilterBar({ onDay, strip }: { onDay(day: string): void; strip: boolean }) {
  const { world } = useAppData();
  const { who, setWho, role, setRole, calRole, setCalRole, sport, setSport, day, days } =
    useFanzoneFilter();
  const keys = new Set(days.map(dayKey));
  const upcoming = world.matches.filter(
    (i) => keys.has(i.day) && (who === "naehe" || shown(i, who, role, calRole)),
  );
  // Nur Sportarten anbieten, die in der Auswahl vorkommen
  const sports = SPORTS.filter(
    (s) => s === sport || upcoming.some((i) => i.sport === s),
  );
  const marked = new Set(
    upcoming.filter((i) => !sport || i.sport === sport).map((i) => i.day),
  );
  return (
    <div className="shrink-0 pb-2">
      <div className="flex gap-2 px-4 pt-1">
        <SelectChip<Who>
          label="Welche Spiele"
          value={who}
          active
          onChange={setWho}
          options={[
            { value: "kalender", label: "Mein Kalender", short: "Kalender", icon: WHO_ICON.kalender },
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
        {who === "kalender" && (
          <SelectChip<CalRole>
            label="Im Kalender"
            value={calRole}
            active={calRole !== "alle"}
            onChange={setCalRole}
            options={[
              { value: "alle", label: "Spielen und zuschauen", short: "Rolle" },
              { value: "play", label: "Ich spiele", short: "Spielen", icon: <ROLE_TONE.play.Icon size={18} weight="fill" aria-hidden /> },
              { value: "watch", label: "Ich schaue zu", short: "Zuschauen", icon: <ROLE_TONE.watch.Icon size={18} weight="fill" aria-hidden /> },
            ]}
          />
        )}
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
      {strip && (
        <div className="mt-1">
          <DateStrip days={days} selected={day} marked={marked} onSelect={onDay} />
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

/** Liste: oben «Für dich», dann die Spiele nach Tag. In der Nähe: nur der gewählte Tag. */
export function FanzoneList({ scrollRef, onDay }: { scrollRef: RefObject<HTMLDivElement | null>; onDay(day: string): void }) {
  const { who } = useFanzoneFilter();
  if (who === "kalender") return <CalendarList scrollRef={scrollRef} onDay={onDay} />;
  return <GamesList scrollRef={scrollRef} />;
}

const monthLong = new Intl.DateTimeFormat("de-CH", { month: "long" });

/**
 * Mein Kalender: Monat oben, darunter die Termine nach Tag. Was vorbei ist,
 * steht im laufenden Monat am Schluss, damit das Nächste zuoberst bleibt.
 */
function CalendarList({ scrollRef, onDay }: { scrollRef: RefObject<HTMLDivElement | null>; onDay(day: string): void }) {
  const { world } = useAppData();
  const { openMatch, openContest } = useUi();
  const { calRole, sport, day, today, month, setMonth } = useFanzoneFilter();
  const at = now();
  // Wo ich eingeladen habe, steht unter dem Termin, wie die Antworten stehen
  const sentBy = new Map(world.plans.filter((p) => p.mine === "organizer").map((p) => [p.info.match.id, p]));
  const all = calendarEntries(world, at).filter(
    (e) => (calRole === "alle" || e.role === calRole) && (!sport || e.info.sport === sport),
  );
  const inMonth = all.filter(
    (e) => e.info.start.getFullYear() === month.getFullYear() && e.info.start.getMonth() === month.getMonth(),
  );
  // Meine angekündigten Wettkämpfe; sie haben keine Sportart aus der Filterliste
  const contests = calRole === "watch" || sport ? [] : world.announced.filter((c) => c.user.id === world.me.id && dayKey(c.day) >= dayKey(today));
  const contestsInMonth = contests.filter((c) => c.day.getFullYear() === month.getFullYear() && c.day.getMonth() === month.getMonth());
  const coming = inMonth.filter((e) => !e.past);
  const done = inMonth.filter((e) => e.past);
  const upcoming = all.filter((e) => !e.past);
  const byDay = (list: CalendarEntry[]) => {
    const groups = new Map<string, CalendarEntry[]>();
    for (const e of list) groups.set(e.info.day, [...(groups.get(e.info.day) ?? []), e]);
    return [...groups.values()];
  };
  const [feedOpen, setFeedOpen] = useState(false);
  const monthName = monthLong.format(month);
  const what = calRole === "play" ? "spielst du nicht" : calRole === "watch" ? "schaust du nirgends zu" : "hast du nichts vor";
  /** Ein kommender Tag: Wettkämpfe zuerst, dann die Spiele */
  const comingDays = [...new Set([...coming.map((e) => e.info.day), ...contestsInMonth.map((c) => dayKey(c.day))])].sort().map((key) => {
    const games = coming.filter((e) => e.info.day === key);
    const own = contestsInMonth.filter((c: ContestEntry) => dayKey(c.day) === key);
    return (
      <section key={key} data-day={key}>
        <DayHeading>{formatDayHeading(own[0]?.day ?? games[0].info.start, today)}</DayHeading>
        {own.map((c) => (
          <ContestRow key={c.id} contest={c} onOpen={() => openContest(c.id)} />
        ))}
        {games.map((e) => (
          <CalendarRow key={e.info.match.id} entry={e} sent={sentBy.get(e.info.match.id)} onOpen={() => openMatch(e.info.match.id)} />
        ))}
      </section>
    );
  });
  const day$ = (list: CalendarEntry[]) => (
    <section key={list[0].info.day} data-day={list[0].info.day}>
      <DayHeading>{formatDayHeading(list[0].info.start, today)}</DayHeading>
      {list.map((e) => (
        <CalendarRow key={e.info.match.id} entry={e} sent={sentBy.get(e.info.match.id)} onOpen={() => openMatch(e.info.match.id)} />
      ))}
    </section>
  );
  return (
    <div ref={scrollRef} className="no-scrollbar relative min-h-0 flex-1 overflow-y-auto">
      <MonthGrid
        month={month}
        today={today}
        selected={day}
        entries={all}
        contestDays={contests.map((c) => dayKey(c.day))}
        onMonth={(delta) => setMonth(shiftMonth(month, delta))}
        onSelect={onDay}
      />
      {account ? (
        <>
          <button
            type="button"
            onClick={() => setFeedOpen(true)}
            className="card mx-4 mt-3 flex min-h-16 w-[calc(100%-2rem)] items-center gap-3 px-4 py-2 text-left active:bg-surface"
          >
            <ArtGlyph name="kalender" size={40} />
            <span className="min-w-0 flex-1">
              <span className="t-body-strong block">Live-Kalender abonnieren</span>
              <span className="t-meta block text-ink-2">Deine Spiele und Zusagen im Handy-Kalender, immer aktuell</span>
            </span>
            <CaretRight size={16} aria-hidden className="shrink-0 text-ink-3" />
          </button>
          <CalendarFeedSheet
            open={feedOpen}
            onClose={() => setFeedOpen(false)}
            onFile={upcoming.length > 0 ? () => saveToCalendar(upcoming) : undefined}
          />
        </>
      ) : (
        upcoming.length > 0 && (
          <button
            type="button"
            onClick={() => saveToCalendar(upcoming)}
            className="card mx-4 mt-3 flex min-h-16 w-[calc(100%-2rem)] items-center gap-3 px-4 py-2 text-left active:bg-surface"
          >
            <ArtGlyph name="kalender" size={40} />
            <span className="min-w-0 flex-1">
              <span className="t-body-strong block">Im Handy-Kalender speichern</span>
              <span className="t-meta block text-ink-2">
                {plural(upcoming.length, "kommendes Spiel", "kommende Spiele")}, als Datei für deinen Kalender
              </span>
            </span>
            <CaretRight size={16} aria-hidden className="shrink-0 text-ink-3" />
          </button>
        )
      )}
      {inMonth.length + contestsInMonth.length === 0 ? (
        <div className="mt-6 px-5 text-center">
          <Art name="leer-kalender" className="h-40 w-auto" />
          <p className="t-meta mt-3 text-ink-2">
          Im {monthName} {what}. Tippe bei einem Spiel auf «Ich komme», oder hol den Spielplan deines Teams, dann steht es hier.
        </p>
        </div>
      ) : (
        <>
          {comingDays}
          {done.length > 0 && (
            <>
              <h2 className="t-meta-strong mt-6 px-5 text-ink-2">
                {comingDays.length > 0 ? `Schon vorbei im ${monthName}` : `Im ${monthName}`}
              </h2>
              {byDay(done).map(day$)}
            </>
          )}
        </>
      )}
      <div className="h-8" />
    </div>
  );
}

function GamesList({ scrollRef }: { scrollRef: RefObject<HTMLDivElement | null> }) {
  const { world, setGoing } = useAppData();
  const { openMatch, openPlan } = useUi();
  const { who, role, sport, day, days, today } = useFanzoneFilter();
  const at = now();
  const here = useHere();
  const km = (info: MatchInfo) => metres(here, info.venue) / 1000;

  // Offene Einladungen stehen in Home; hier nur, was schon abgemacht ist
  const plans = world.plans.filter((p) => p.mine === "organizer" || p.mine === "going");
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
              <h2 className="t-title mt-4 px-5">Mit Freunden</h2>
              {plans.map((plan) => (
                <PlanCard
                  key={`${plan.organizer.id}-${plan.info.match.id}`}
                  plan={plan}
                />
              ))}
            </>
          )}
          {friendGroups.length === 0 && !hero ? (
            <p className="t-meta mt-6 px-5 text-ink-2">
              {`In den nächsten 14 Tagen spielt keiner deiner Freunde${sport ? ` ${SPORT_LABEL[sport]}` : ""}. Schau unter «In der Nähe».`}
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
        <div className="mt-6 px-5 text-center">
          <ArtGlyph name="pin" size={72} className="mx-auto" />
          <p className="t-meta mt-3 text-ink-2">
          An diesem Tag ist im Umkreis von {NEAR_KM} km nichts angesetzt. Wähl
          einen anderen Tag oder eine andere Sportart.
        </p>
        </div>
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
    world.myTeams.length > 0 || world.matches.some((i) => calendarRole(i) !== null) ? "kalender" : "freunde",
  );
  // Von Home aus geöffnet: gleich die Spiele der Freunde
  useEffect(() => {
    const show = (e: Event) => setWho((e as CustomEvent<Who>).detail);
    window.addEventListener(SHOW_WHO_EVENT, show);
    return () => window.removeEventListener(SHOW_WHO_EVENT, show);
  }, []);
  const [role, setRole] = useState<Role>("alle");
  const [calRole, setCalRole] = useState<CalRole>("alle");
  const [month, setMonth] = useState(() => shiftMonth(today, 0));
  const [sport, setSport] = useState<Sport | null>(null);
  const [day, setDay] = useState(dayKey(today));
  const listRef = useRef<HTMLDivElement>(null);
  // Beim Öffnen und bei neuem Filter: auf den nächsten Tag mit Spielen springen
  const firstDay = useMemo(() => {
    const keys = days.map(dayKey);
    const withGames = new Set(
      world.matches
        .filter((i) => (who === "naehe" ? !i.ownMatch : shown(i, who, role, calRole)) && (!sport || i.sport === sport))
        .map((i) => i.day),
    );
    return keys.find((k) => withGames.has(k)) ?? keys[0];
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [who, role, calRole, sport, days]);
  useEffect(() => setDay(firstDay), [firstDay]);
  // In der Liste springt ein Tag zum ersten Spiel ab diesem Tag; Karte und Nähe zeigen nur den Tag
  const pickDay = (key: string) => {
    setDay(key);
    if (view !== "liste" || who === "naehe") return;
    // Im Kalender: Tag eines anderen Monats wechselt den Monat
    const picked = new Date(`${key}T12:00`);
    if (who === "kalender" && (picked.getMonth() !== month.getMonth() || picked.getFullYear() !== month.getFullYear())) {
      setMonth(shiftMonth(picked, 0));
      return;
    }
    const list = listRef.current;
    const sections = [...(list?.querySelectorAll<HTMLElement>("[data-day]") ?? [])];
    const target =
      sections.find((el) => el.dataset.day === key) ??
      (who === "kalender" ? undefined : sections.find((el) => (el.dataset.day ?? "") >= key));
    if (list && target) list.scrollTo({ top: target.offsetTop, behavior: "smooth" });
  };
  return (
    <FilterContext.Provider
      value={{ who, setWho, role, setRole, calRole, setCalRole, month, setMonth, sport, setSport, day, setDay, days, today }}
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
        <FilterBar onDay={pickDay} strip={!(who === "kalender" && view === "liste")} />
        {/* Die Karte bleibt eingehängt, damit sie beim Wechsel nicht neu lädt */}
        <div
          className={
            view === "karte" ? "flex min-h-0 flex-1 flex-col" : "hidden"
          }
        >
          {map}
        </div>
        {view === "liste" && <FanzoneList scrollRef={listRef} onDay={pickDay} />}
      </div>
    </FilterContext.Provider>
  );
}
