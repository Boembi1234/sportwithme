import { CaretDown, CaretRight, Check } from "@phosphor-icons/react";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { diffDays, formatTime, formatWeekdayLong } from "../domain/dates";
import type { MatchInfo } from "../domain/world";
import { AvatarStack, type Person } from "./Avatar";
import { leagueLabel } from "./MatchCard";
import { SportIcon } from "./SportIcon";

const first = (name: string) => name.split(" ")[0];

function names(list: string[], max = 2): string {
  if (list.length <= max)
    return list.length > 1
      ? `${list.slice(0, -1).join(", ")} und ${list[list.length - 1]}`
      : list.join("");
  return `${list.slice(0, max).join(", ")} und ${list.length - max} weitere`;
}

function unique<T extends { id: string }>(list: T[]): T[] {
  return list.filter((u, i) => list.findIndex((v) => v.id === u.id) === i);
}

/** Wer aus der Crew dabei ist, als Satz: «Tim spielt, Nina schaut zu» */
export function crewLine(info: MatchInfo): string {
  const players = unique(info.friendsPlaying).map((u) => first(u.name));
  const playerIds = new Set(info.friendsPlaying.map((u) => u.id));
  const fans = unique([...info.friendsGoing, ...info.friendsCheckedIn])
    .filter((u) => !playerIds.has(u.id))
    .map((u) => first(u.name));
  const parts: string[] = [];
  if (info.mePlayer) parts.push("Du spielst");
  if (players.length)
    parts.push(`${names(players)} ${players.length > 1 ? "spielen" : "spielt"}`);
  if (info.iGo && !info.mePlayer) parts.push("Du gehst hin");
  if (fans.length)
    parts.push(`${names(fans)} ${fans.length > 1 ? "schauen zu" : "schaut zu"}`);
  return parts.join(", ");
}

function crewPeople(info: MatchInfo): Person[] {
  const playerIds = new Set(info.friendsPlaying.map((u) => u.id));
  return [
    ...unique(info.friendsPlaying).map((user) => ({ user, playing: true })),
    ...unique([...info.friendsGoing, ...info.friendsCheckedIn])
      .filter((u) => !playerIds.has(u.id))
      .map((user) => ({ user, playing: false })),
  ];
}

interface GameRowProps {
  info: MatchInfo;
  onOpen(): void;
  /** Rechts statt der Avatare, z. B. die Distanz */
  aside?: string;
}

/** Ein Spiel als Zeile: Zeit links, beide Teams, Halle, wer aus der Crew dabei ist */
export function GameRow({ info, onOpen, aside }: GameRowProps) {
  const line = crewLine(info);
  return (
    <button
      type="button"
      onClick={onOpen}
      className="relative flex w-full items-start gap-3 px-4 py-3 text-left after:absolute after:bottom-0 after:left-18 after:right-0 after:h-px after:bg-line last:after:hidden active:bg-surface"
    >
      <span className="flex w-11 shrink-0 flex-col gap-1">
        <time dateTime={info.match.start} className="t-body-strong tabular">
          {formatTime(info.start)}
        </time>
        <SportIcon sport={info.sport} size={20} aria-hidden className="text-ink-2" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="t-body-strong block truncate">{info.home.name}</span>
        <span className="t-body-strong block truncate">{info.away.name}</span>
        <span className="t-meta mt-0.5 block truncate text-ink-2">
          {info.venue.name}, {leagueLabel(info)}
        </span>
        {line && <span className="t-meta-strong mt-1 block">{line}</span>}
      </span>
      <span className="flex shrink-0 items-center gap-1 self-center">
        {aside ? (
          <span className="t-meta tabular text-ink-2">{aside}</span>
        ) : (
          <AvatarStack people={crewPeople(info)} size={24} />
        )}
        <CaretRight size={16} aria-hidden className="text-ink-2" />
      </span>
    </button>
  );
}

interface HeroGameProps {
  info: MatchInfo;
  today: Date;
  onOpen(): void;
  onPlan(): void;
  onGo(): void;
}

/** Aufmacher «Für dich»: warum dieses Spiel, die Teams gross, ein Knopf zum Abmachen */
export function HeroGame({ info, today, onOpen, onPlan, onGo }: HeroGameProps) {
  const line = crewLine(info);
  const diff = diffDays(info.start, today);
  const when = diff === 0 ? "Heute" : diff === 1 ? "Morgen" : formatWeekdayLong(info.start);
  return (
    <section className="border-b-8 border-surface px-4 pb-4 pt-4">
      <h2 className="t-title">Für dich</h2>
      <button type="button" onClick={onOpen} className="mt-3 block w-full text-left active:opacity-80">
        <span className="t-meta-strong tabular block text-ink-2">
          {when}, {formatTime(info.start)}, {info.venue.name}
        </span>
        <span className="t-display mt-1 block truncate leading-tight">{info.home.name}</span>
        <span className="t-display block truncate leading-tight">{info.away.name}</span>
        <span className="mt-2 flex items-center gap-2">
          <SportIcon sport={info.sport} size={20} aria-hidden className="shrink-0 text-ink-2" />
          <span className="t-meta min-w-0 truncate text-ink-2">{leagueLabel(info)}</span>
        </span>
        {line && (
          <span className="mt-3 flex items-center gap-2">
            <AvatarStack people={crewPeople(info)} size={24} />
            <span className="t-body-strong min-w-0">{line}</span>
          </span>
        )}
      </button>
      <div className="mt-4 flex gap-2">
        <button
          type="button"
          onClick={onPlan}
          className="t-body-strong flex h-12 flex-1 items-center justify-center rounded-md bg-accent text-paper active:bg-accent-pressed"
        >
          Abmachen
        </button>
        <button
          type="button"
          onClick={onGo}
          aria-pressed={info.iGo}
          className={[
            "t-body-strong flex h-12 items-center justify-center gap-2 rounded-md px-4",
            info.iGo ? "bg-ink text-paper" : "inset-ring inset-ring-line active:bg-surface",
          ].join(" ")}
        >
          {info.iGo && <Check size={16} weight="bold" aria-hidden />}
          {info.iGo ? "Du gehst hin" : "Ich gehe hin"}
        </button>
      </div>
    </section>
  );
}

interface SelectChipProps<T extends string> {
  label: string;
  value: T;
  options: { value: T; label: string; icon?: ReactNode; short?: string }[];
  onChange(value: T): void;
  /** Hervorgehoben, wenn nicht die Grundeinstellung gewählt ist */
  active?: boolean;
}

/** Chip mit Pfeil; öffnet eine kleine Auswahl darunter */
export function SelectChip<T extends string>({ label, value, options, onChange, active = false }: SelectChipProps<T>) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const current = options.find((o) => o.value === value) ?? options[0];
  useEffect(() => {
    if (!open) return;
    const close = (e: PointerEvent) => {
      if (!ref.current?.contains(e.target as Node)) setOpen(false);
    };
    const key = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("pointerdown", close);
    window.addEventListener("keydown", key);
    return () => {
      document.removeEventListener("pointerdown", close);
      window.removeEventListener("keydown", key);
    };
  }, [open]);
  return (
    <div ref={ref} className="relative shrink-0">
      <button
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={`${label}: ${current.label}`}
        onClick={() => setOpen((o) => !o)}
        className="group -my-1 flex h-11 items-center"
      >
        <span
          className={[
            "t-meta-strong flex h-9 items-center gap-1 whitespace-nowrap rounded-full pl-3 pr-2 transition-colors duration-100 ease-out",
            active ? "bg-ink text-paper" : "bg-paper text-ink inset-ring inset-ring-line-strong group-active:bg-surface",
          ].join(" ")}
        >
          {current.icon}
          {current.short ?? current.label}
          <CaretDown size={14} weight="bold" aria-hidden className="ml-0.5" />
        </span>
      </button>
      {open && (
        <ul
          role="listbox"
          aria-label={label}
          className="absolute left-0 top-full z-30 mt-1 min-w-48 rounded-md bg-paper py-1 shadow-float"
        >
          {options.map((o) => (
            <li key={o.value}>
              <button
                type="button"
                role="option"
                aria-selected={o.value === value}
                onClick={() => {
                  onChange(o.value);
                  setOpen(false);
                }}
                className="t-body flex h-11 w-full items-center gap-2 px-4 text-left active:bg-surface"
              >
                {o.icon}
                <span className="flex-1">{o.label}</span>
                {o.value === value && <Check size={16} weight="bold" aria-hidden />}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
