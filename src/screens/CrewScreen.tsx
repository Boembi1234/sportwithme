import { showSpiele } from "./Fanzone";
import { confirmAction } from "../ui/Feedback";
import {
  Binoculars,
  ChatCircle,
  Check,
  CaretRight,
  DotsThree,
  Flag,
  HandFist,
  MagnifyingGlass,
  Question,
  Medal,
  Prohibit,
  TShirt,
  UserPlus,
} from "@phosphor-icons/react";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { now } from "../domain/clock";
import {
  addDays,
  formatDateShort,
  formatDayHeading,
  formatTime,
  startOfDay,
} from "../domain/dates";
import { leagueName, type FlagTarget, type User } from "../domain/types";
import {
  isOver,
  outcome,
  pendingReport,
  reportHighlights,
} from "../domain/reports";
import type { CheckInItem, FeedItem, MatchInfo, ReportItem } from "../domain/world";
import { OPEN_PLACE } from "../domain/place";
import { StartSteps, useStartSteps } from "../ui/StartSteps";
import { useAppData } from "../state/AppData";
import { addSkipped, readSkipped } from "../domain/skipped";
import { crewWeekend } from "../domain/weekend";
import { sharedMilestone } from "../domain/compare";
import { PlannedRow } from "../ui/Planned";
import { Invitations } from "../ui/Invitations";
import { upcomingEntries } from "../domain/calendar";
import { readVisit, sinceLast, writeVisit, type SinceLast } from "../domain/since";
import { useUi } from "../state/Ui";
import { Avatar, AvatarStack } from "../ui/Avatar";
import { Button } from "../ui/Button";
import { Chip } from "../ui/Chip";
import { Art, ArtGlyph } from "../ui/Art";
import { leagueLabel } from "../ui/MatchCard";
import {
  ApplauseButton,
  ReportNotes,
  ReportPhotos,
  ReportStats,
} from "../ui/ReportBody";
import { TeamBadge } from "../ui/TeamBadge";
import { Screen } from "../ui/Screen";
import { Sheet } from "../ui/Sheet";
import { plural } from "../domain/player";
import { SportIcon } from "../ui/SportIcon";
import { Stamp } from "../ui/Stamp";

function join(parts: string[]) {
  if (parts.length <= 1) return parts.join("");
  return `${parts.slice(0, -1).join(", ")} und ${parts[parts.length - 1]}`;
}

const firstName = (user: User) => user.name.split(" ")[0];

type Tone = "win" | "loss" | "draw" | "fan" | "neutral";

const TEXT: Record<Tone, string> = {
  win: "text-win-text",
  loss: "text-loss",
  draw: "text-draw",
  fan: "text-fan-text",
  neutral: "text-ink-2",
};
const BG: Record<Tone, string> = {
  win: "bg-win",
  loss: "bg-loss",
  draw: "bg-draw",
  fan: "bg-fan",
  neutral: "bg-ink",
};

/**
 * Anzeigetafel: das Resultat ist der Hauptdarsteller. Eigenes Team fett,
 * der Verlierer mit normalem Gewicht statt blasser; Wappen oder Teamfarbe.
 */
function Scoreboard({
  info,
  ownTeamIds,
  tone,
  label,
  aside,
}: {
  info: MatchInfo;
  ownTeamIds: Set<string>;
  tone: Tone;
  label?: string;
  aside?: ReactNode;
}) {
  const r = info.result;
  const rows = [
    { team: info.home, score: r?.home, other: r?.away },
    { team: info.away, score: r?.away, other: r?.home },
  ];
  const ownColor = rows.find((row) => ownTeamIds.has(row.team.id))?.team.color;
  return (
    <span
      className="flex items-center gap-3 px-4 pb-1"
      aria-label={
        r
          ? `${label ? `${label}, ` : ""}${info.home.name} ${r.home}, ${info.away.name} ${r.away}`
          : `${info.home.name} gegen ${info.away.name}`
      }
    >
      <span
        aria-hidden
        className="flex min-w-0 flex-1 flex-col gap-1 border-l-4 pl-3"
        style={{ borderColor: ownColor ?? "var(--color-line)" }}
      >
        {label && (
          <span className={["t-meta-strong", TEXT[tone]].join(" ")}>{label}</span>
        )}
        {rows.map(({ team, score, other }) => {
          const won = score !== undefined && other !== undefined && score > other;
          const own = ownTeamIds.has(team.id);
          return (
            <span key={team.id} className="flex min-h-10 items-center gap-3">
              <TeamBadge name={team.name} crestUrl={team.crestUrl} color={team.color} />
              <span
                className={[
                  "t-title min-w-0 flex-1 truncate",
                  own || (won && ownTeamIds.size === 0) ? "font-bold!" : "font-normal!",
                ].join(" ")}
              >
                {team.name}
              </span>
              {score !== undefined && (
                <span
                  className={[
                    "t-numeral tabular leading-none",
                    won || score === other ? "" : "font-normal!",
                  ].join(" ")}
                >
                  {score}
                </span>
              )}
            </span>
          );
        })}
      </span>
      {aside}
    </span>
  );
}

/** Kopf jeder Karte: wer und in welcher Rolle (Farbe und Icon) */
function CardHead({
  people,
  name,
  role,
  tone,
  when,
}: {
  people: User[];
  name: string;
  role: "played" | "watched";
  tone: Tone;
  when: Date;
}) {
  const RoleIcon = role === "played" ? TShirt : Binoculars;
  return (
    <span className="flex items-center gap-3 py-3 pl-4 pr-14">
      <span className="relative shrink-0">
        {people.length > 1 ? (
          <AvatarStack
            people={people.map((user) => ({ user, playing: false }))}
          />
        ) : (
          <Avatar user={people[0]} />
        )}
        <span
          aria-hidden
          className={[
            "absolute -bottom-1 -right-1 grid size-5 place-items-center rounded-full text-paper ring-2 ring-paper",
            BG[tone],
          ].join(" ")}
        >
          <RoleIcon size={12} weight="fill" />
        </span>
      </span>
      <span className="min-w-0 flex-1">
        <span className="t-body-strong block truncate">{name}</span>
        <span className="t-meta flex items-center gap-1 text-ink-2">
          <span className={["font-semibold", TEXT[tone]].join(" ")}>
            {role === "played" ? "Gespielt" : "Zugeschaut"}
          </span>
          <span>{formatDateShort(when)}</span>
        </span>
      </span>
    </span>
  );
}

/** Eine Zeile unter dem Bild: Sportart, Liga, wer noch da war */
function CardFoot({ info, others }: { info: MatchInfo; others: User[] }) {
  return (
    <span className="flex h-11 items-center gap-3 px-4">
      <SportIcon
        sport={info.sport}
        size={20}
        aria-hidden
        className="shrink-0 text-ink-2"
      />
      <span className="t-meta min-w-0 truncate text-ink-2">
        {[leagueLabel(info), info.venue.name === OPEN_PLACE ? '' : info.venue.name].filter(Boolean).join(', ')}
      </span>
      <span className="ml-auto shrink-0">
        <AvatarStack
          size={24}
          people={others.map((user) => ({ user, playing: false }))}
        />
      </span>
    </span>
  );
}

/** Der Stempel klebt schräg in der Ecke des Bildes */
function PostStamp({ info, mine }: { info: MatchInfo; mine: boolean }) {
  return (
    <span className="absolute right-3 top-3 rotate-[-8deg] rounded-full bg-paper">
      <Stamp
        venue={info.venue.name}
        city={info.venue.city}
        date={info.start}
        size={72}
        tone={mine ? "mine" : "neutral"}
      />
    </span>
  );
}


/** Ziel für Melden und Blockieren im ⋯-Menü einer Karte */
interface MenuTarget {
  user: User;
  type: FlagTarget;
  id: string;
}

/** ⋯ oben rechts auf einer Karte; liegt neben, nicht im Karten-Knopf */
function MenuButton({
  target,
  onMenu,
}: {
  target: MenuTarget | null;
  onMenu(target: MenuTarget): void;
}) {
  if (!target) return null;
  return (
    <button
      type="button"
      aria-label={`Weitere Aktionen zum Beitrag von ${target.user.name}`}
      onClick={() => onMenu(target)}
      className="absolute right-2 top-2 grid size-11 place-items-center rounded-full text-ink-2 active:bg-surface"
    >
      <DotsThree size={24} weight="bold" aria-hidden />
    </button>
  );
}

/** Die letzten zwei Kommentare unter einer Karte */
function CommentPreview({ info, me }: { info: MatchInfo; me: User }) {
  const last = info.comments.slice(-2);
  if (last.length === 0) return null;
  return (
    <span className="block px-4 pt-1">
      {last.map((c) => (
        <span key={c.id} className="t-meta block truncate">
          <span className="font-semibold">
            {c.user.id === me.id ? "Du" : firstName(c.user)}
          </span>{" "}
          {c.body}
        </span>
      ))}
    </span>
  );
}

/** Applaus, Kommentieren und Teilen unter einer Karte */
function CardActions({
  info,
  onApplause,
  onShare,
  onComments,
}: {
  info: MatchInfo;
  onApplause?(on: boolean): void;
  onShare?(): void;
  onComments(): void;
}) {
  const n = info.comments.length;
  return (
    <div className="flex items-center gap-2 px-4 pb-1">
      {onApplause && (
        <ApplauseButton info={info} onToggle={onApplause} onShare={onShare} />
      )}
      <button
        type="button"
        onClick={onComments}
        className="t-meta-strong ml-auto flex h-11 items-center gap-2 rounded-full px-2 text-ink-2 active:bg-surface"
      >
        <ChatCircle size={20} aria-hidden />
        {n > 2 ? `Alle ${n} Kommentare` : n > 0 ? "Antworten" : "Kommentieren"}
      </button>
    </div>
  );
}

/** «Nina, Luca und du» */
function fanNames(users: User[], me: User): string {
  const others = users.filter((u) => u.id !== me.id);
  const withMe = others.length < users.length;
  if (others.length === 0) return "Du";
  if (others.length === 1 && !withMe) return others[0].name;
  return join([...others.map(firstName), ...(withMe ? ["du"] : [])]);
}

/** Ein Beitrag pro Spiel für alle Check-ins der Crew */
function Post({
  items,
  me,
  onOpen,
  onMenu,
}: {
  items: CheckInItem[];
  me: User;
  onOpen(): void;
  onMenu(target: MenuTarget): void;
}) {
  const { info } = items[0];
  const users = items.map((i) => i.user);
  const mine = users.some((u) => u.id === me.id);
  const photo = items.find((i) => i.photo);
  const notes = items.filter((i) => i.note);
  const other = items.find((i) => i.user.id !== me.id)?.user;
  // Wer noch dort war: wer spielte und wer mit zuschaute, ohne die Autoren
  const others = [
    ...info.friendsPlaying,
    ...items[0].companions,
  ].filter((u, i, all) => !users.some((a) => a.id === u.id) && all.findIndex((x) => x.id === u.id) === i);
  const at = new Date(Math.max(...items.map((i) => i.at.getTime())));
  const stamp = (
    <span aria-hidden className="shrink-0 rotate-[-8deg]">
      <Stamp venue={info.venue.name} city={info.venue.city} date={info.start} size={64} tone={mine ? "mine" : "neutral"} />
    </span>
  );

  return (
    <li className="card relative mx-4 mb-3 overflow-hidden pb-1">
      <button
        type="button"
        onClick={onOpen}
        className="block w-full text-left active:bg-surface"
      >
        <CardHead
          people={users}
          name={fanNames(users, me)}
          role="watched"
          tone="fan"
          when={at}
        />
        {photo?.photo && (
          <span className="relative mb-3 block">
            <img
              src={photo.photo}
              alt={`Foto von ${photo.user.id === me.id ? "dir" : firstName(photo.user)} bei ${info.home.name} gegen ${info.away.name}`}
              loading="lazy"
              className="block aspect-[4/3] w-full bg-surface object-cover"
            />
            <PostStamp info={info} mine={mine} />
          </span>
        )}
        <Scoreboard info={info} ownTeamIds={new Set()} tone="fan" aside={photo ? undefined : stamp} />
        {notes.map((n) => (
          <span key={n.user.id} className="t-body block px-4 pt-2">
            {notes.length > 1 || users.length > 1 ? (
              <span className="font-semibold">{n.user.id === me.id ? "Du" : firstName(n.user)}: </span>
            ) : null}
            {n.note}
          </span>
        ))}
        <CardFoot info={info} others={others} />
        <CommentPreview info={info} me={me} />
      </button>
      <CardActions info={info} onComments={onOpen} />
      <MenuButton
        target={
          other
            ? {
                user: other,
                type: "check_in",
                id: `${info.match.id}:${other.id}`,
              }
            : null
        }
        onMenu={onMenu}
      />
    </li>
  );
}

/** "Du und Tim", "Lena Meier", "Du, Tim und Jonas" */
function authors(info: MatchInfo, me: User): string {
  if (info.reports.length === 1)
    return info.reports[0].user.id === me.id ? "Du" : info.reports[0].user.name;
  return join(
    info.reports.map((r) => (r.user.id === me.id ? "Du" : firstName(r.user))),
  );
}

const OUTCOME_LABEL = {
  win: "Sieg",
  loss: "Niederlage",
  draw: "Unentschieden",
};

/** Ein Beitrag pro Spiel, auch wenn mehrere aus dem Freundeskreis berichten */
function ReportPost({
  item,
  me,
  highlights,
  onOpen,
  onApplause,
  onShare,
  onMenu,
}: {
  item: ReportItem;
  me: User;
  highlights: string[];
  onOpen(): void;
  onApplause(on: boolean): void;
  onShare(): void;
  onMenu(target: MenuTarget): void;
}) {
  const { info } = item;
  const teamIds = new Set(info.reports.map((r) => r.team.id));
  const ownTeamId = teamIds.size === 1 ? [...teamIds][0] : undefined;
  const ended = ownTeamId ? outcome(info, ownTeamId) : null;
  const tone: Tone = ended ?? "neutral";
  const label = ended
    ? `${OUTCOME_LABEL[ended]}${info.result?.note ? ` ${info.result.note}` : ""}`
    : undefined;
  const others = [...(info.iCheckedIn ? [me] : []), ...info.friendsCheckedIn];
  const author = info.reports.find((r) => r.user.id !== me.id)?.user;

  return (
    <li className="card relative mx-4 mb-3 overflow-hidden pb-1">
      <button
        type="button"
        onClick={onOpen}
        className="block w-full text-left active:bg-surface"
      >
        <CardHead
          people={info.reports.map((r) => r.user)}
          name={authors(info, me)}
          role="played"
          tone={tone}
          when={info.start}
        />
        {info.reports.some((r) => r.photo) && (
          <span className="mb-3 block px-4">
            <ReportPhotos info={info} me={me} />
          </span>
        )}
        <Scoreboard info={info} ownTeamIds={teamIds} tone={tone} label={label} />
        {item.tournament && (
          <span className="block px-4 pt-3">
            <span className="t-body-strong block">
              Turnier, {item.tournament.length} Spiele
            </span>
            <span className="mt-1 block divide-y divide-line border-y border-line">
              {item.tournament.map((g) => {
                const own = info.reports[0].team.id;
                const opp = g.home.id === own ? g.away : g.home;
                const r = g.result;
                const o = outcome(g, own);
                return (
                  <span key={g.match.id} className="flex min-h-10 items-center gap-2">
                    <span
                      aria-hidden
                      className={[
                        "size-2 shrink-0 rounded-full",
                        o === "win" ? "bg-win" : o === "loss" ? "bg-loss" : o === "draw" ? "bg-draw" : "bg-line",
                      ].join(" ")}
                    />
                    <span className="t-body min-w-0 flex-1 truncate">gegen {opp.name}</span>
                    <span className="t-body-strong tabular">
                      {r ? (g.home.id === own ? `${r.home}:${r.away}` : `${r.away}:${r.home}`) : "–"}
                    </span>
                  </span>
                );
              })}
            </span>
          </span>
        )}
        <span className="block px-4 pt-3">
          <ReportStats info={info} me={me} compact />
          {highlights.length > 0 && (
            <span className="mt-2 flex flex-wrap gap-2">
              {highlights.map((h) => (
                <span
                  key={h}
                  className="t-caption flex h-6 items-center gap-1 rounded-sm bg-surface px-2 font-semibold"
                >
                  <Medal size={16} weight="fill" aria-hidden />
                  {h}
                </span>
              ))}
            </span>
          )}
          <ReportNotes info={info} me={me} />
        </span>
        <CardFoot info={info} others={others} />
        <CommentPreview info={info} me={me} />
      </button>
      <CardActions
        info={info}
        onApplause={onApplause}
        onShare={onShare}
        onComments={onOpen}
      />
      <MenuButton
        target={
          author
            ? {
                user: author,
                type: "report",
                id: `${info.match.id}:${author.id}`,
              }
            : null
        }
        onMenu={onMenu}
      />
    </li>
  );
}

/** Melden oder Blockieren, als kleines Sheet */
function CardMenu({
  target,
  onClose,
}: {
  target: MenuTarget | null;
  onClose(): void;
}) {
  const { reportContent, block } = useAppData();
  const [done, setDone] = useState(false);
  const first = target ? firstName(target.user) : "";
  const close = () => {
    setDone(false);
    onClose();
  };
  return (
    <Sheet open={target !== null} onClose={close} label="Beitrag">
      <div className="px-4 pb-8">
        {done ? (
          <p role="status" className="t-body">
            Danke. Wir schauen uns den Beitrag an.
          </p>
        ) : (
          <>
            <button
              type="button"
              onClick={async () => {
                if (!target) return;
                await reportContent(target.type, target.id);
                setDone(true);
              }}
              className="t-body flex h-12 w-full items-center gap-3 border-b border-line text-left active:bg-surface"
            >
              <Flag size={20} aria-hidden /> Beitrag melden
            </button>
            <button
              type="button"
              onClick={async () => {
                if (!target) return;
                if (
                  !(await confirmAction({
                    title: `${first} blockieren?`,
                    text: "Ihr seht einander danach nicht mehr, und die Freundschaft endet.",
                    action: "Blockieren",
                  }))
                )
                  return;
                await block(target.user.id, true);
                close();
              }}
              className="t-body flex h-12 w-full items-center gap-3 text-left active:bg-surface"
            >
              <Prohibit size={20} aria-hidden /> {first} blockieren
            </button>
          </>
        )}
      </div>
    </Sheet>
  );
}

/** «Tim», «Tim und Nina», «Tim, Nina und 2 weitere» */
function nameList(users: User[]): string {
  const names = [...new Set(users.map(firstName))];
  if (names.length <= 2) return names.join(" und ");
  return `${names.slice(0, 2).join(", ")} und ${names.length - 2} weitere`;
}

/** Statt Terminlisten: eine Zeile, die «Spiele» mit «Freunde» öffnet */
function UpcomingLink({
  today,
  week,
  next,
  names,
  todayDate,
}: {
  today: MatchInfo[];
  week: MatchInfo[];
  next: MatchInfo | undefined;
  names(info: MatchInfo): User[];
  todayDate: Date;
}) {
  const todayPeople = today.flatMap(names);
  const title =
    today.length > 0
      ? todayPeople.length > 0
        ? `Heute: ${nameList(todayPeople)}`
        : `Heute ${plural(today.length, "Spiel", "Spiele")} von Freunden`
      : week.length > 0
        ? `Diese Woche ${plural(week.length, "Spiel", "Spiele")} von Freunden`
        : "Diese Woche spielt keiner deiner Freunde";
  const meta =
    today.length > 0
      ? `Diese Woche ${plural(week.length, "Spiel", "Spiele")} von Freunden`
      : next && week.length === 0
        ? `Als Nächstes: ${formatDayHeading(next.start, todayDate)}, ${formatTime(next.start)}`
        : "Spiele finden und Freunde einladen";
  return (
    <button
      type="button"
      onClick={() => {
        showSpiele("freunde");
      }}
      className="card mx-4 mt-4 flex min-h-16 w-[calc(100%-2rem)] items-center gap-3 px-4 py-3 text-left active:bg-surface"
    >
      <ArtGlyph name="freunde" size={40} />
      <span className="min-w-0 flex-1">
        <span className="t-body-strong block">{title}</span>
        <span className="t-meta block truncate text-ink-2">{meta}</span>
      </span>
      <CaretRight size={20} aria-hidden className="shrink-0 text-ink-3" />
    </button>
  );
}
/** Beiträge, die pro Schritt nachgeladen werden */
const PAGE = 20;

/** Überschrift eines Abschnitts in Home */
function Heading({ children }: { children: string }) {
  return <h2 className="t-title mt-6 px-5">{children}</h2>;
}

/** Ein Hinweis oben in Home: höchstens zwei gleichzeitig */
const STORY_KEY = "sportwithme:story";

/** Spiele, zu denen die Story-Karte schon beantwortet ist */
function readStoryDone(): string[] {
  try {
    return JSON.parse(localStorage.getItem(STORY_KEY) ?? "[]") as string[];
  } catch {
    return [];
  }
}

function writeStoryDone(id: string): string[] {
  const ids = [...readStoryDone().filter((x) => x !== id), id].slice(-50);
  localStorage.setItem(STORY_KEY, JSON.stringify(ids));
  return ids;
}

function Banner({
  dark = false,
  title,
  meta,
  children,
}: {
  dark?: boolean;
  title: string;
  meta: string;
  children: ReactNode;
}) {
  return (
    <div
      className={[
        "mx-4 mt-3 rounded-lg p-4",
        dark ? "on-dark bg-ink text-paper" : "card",
      ].join(" ")}
    >
      <p className="t-body-strong">{title}</p>
      <p className={["t-meta", dark ? "text-paper/75" : "text-ink-2"].join(" ")}>
        {meta}
      </p>
      <div className="mt-3 flex gap-2">{children}</div>
    </div>
  );
}

/** Ein Spiel, das gerade läuft und bei dem jemand aus der Crew ist */
function LiveCard({
  info,
  playing,
  watching,
  me,
}: {
  info: MatchInfo;
  playing: User[];
  watching: User[];
  me: User;
}) {
  const { setGoing, setCheer } = useAppData();
  const { openMatch, openReport } = useUi();
  const star = playing.find((u) => u.id !== me.id);
  const cheered = star ? info.myCheers.has(star.id) : false;
  const cheers = star ? (info.cheers.get(star.id) ?? 0) : 0;
  const going = info.iGo || info.iCheckedIn;
  // Wer selbst spielt, kommt nicht als Fan
  const iPlay = info.iPlay || info.ownMatch || playing.some((u) => u.id === me.id);
  const verb =
    playing.length > 1 ? "spielen" : playing[0]?.id === me.id ? "spielst" : "spielt";
  const line = [
    playing.length
      ? `${join(playing.map((u) => (u.id === me.id ? "Du" : firstName(u))))} ${verb}`
      : "",
    watching.length
      ? `${join(watching.map(firstName))} ${watching.length === 1 ? "schaut zu" : "schauen zu"}`
      : "",
  ]
    .filter(Boolean)
    .join(", ");
  return (
    <li className="card w-72 shrink-0 overflow-hidden">
      <button
        type="button"
        onClick={() => openMatch(info.match.id)}
        className="block w-full p-3 text-left active:bg-surface"
      >
        <span className="t-caption flex items-center gap-2 font-semibold text-ink">
          <span aria-hidden className="size-2 rounded-full bg-gold" />
          Live seit {formatTime(info.start)}
        </span>
        <span className="mt-2 flex items-center gap-3">
          <AvatarStack
            people={[
              ...playing.map((user) => ({ user, playing: true })),
              ...watching.map((user) => ({ user, playing: false })),
            ]}
          />
          <span className="t-body-strong min-w-0 flex-1 truncate">{line}</span>
        </span>
        <span className="t-meta mt-1 block truncate text-ink-2">
          {info.home.name} gegen {info.away.name}
        </span>
        <span className="t-meta flex items-center gap-1 truncate text-ink-2">
          <SportIcon sport={info.sport} size={16} aria-hidden className="shrink-0" />
          <span className="truncate">{info.venue.name}</span>
        </span>
      </button>
      {(!iPlay || star || !info.myReport) && (
      <div className="flex gap-2 px-3 pb-3">
        {iPlay && !info.myReport && (
          <button
            type="button"
            onClick={() => openReport(info.match.id)}
            className="t-meta-strong flex h-11 flex-1 items-center justify-center rounded-full bg-accent text-paper active:bg-accent-pressed"
          >
            Resultat posten
          </button>
        )}
        {!iPlay && (
        <button
          type="button"
          aria-pressed={going}
          disabled={info.iCheckedIn}
          onClick={() => setGoing(info.match.id, !info.iGo)}
          className={[
            "t-meta-strong flex h-11 flex-1 items-center justify-center gap-1 rounded-full",
            going ? "inset-ring-2 inset-ring-ink" : "bg-surface active:bg-line",
          ].join(" ")}
        >
          {going && <Check size={16} weight="bold" aria-hidden />}
          {info.iCheckedIn ? "Du bist dort" : going ? "Du kommst" : "Ich komme"}
        </button>
        )}
        {star && (
          <button
            type="button"
            aria-pressed={cheered}
            aria-label={`Hopp ${firstName(star)}${cheers ? `, ${cheers} bisher` : ""}`}
            onClick={() => setCheer(info.match.id, star.id, !cheered)}
            className={[
              "t-meta-strong flex h-11 items-center justify-center gap-1 rounded-full px-4",
              cheered ? "inset-ring-2 inset-ring-ink" : "bg-surface active:bg-line",
            ].join(" ")}
          >
            <HandFist size={16} weight="fill" aria-hidden />
            Hopp!{cheers > 0 && <span className="tabular">{cheers}</span>}
          </button>
        )}
      </div>
      )}
    </li>
  );
}

/** Home: was heute bei mir ansteht, wer gerade spielt, was diese Woche kommt, wie es lief */
/** Beiträge wie im Feed: Spielberichte und Check-ins, mit eigenem Menü */
export function FeedPosts({
  items,
  onOpenMatch,
}: {
  items: FeedItem[];
  onOpenMatch(matchId: string): void;
}) {
  const { world, setApplause } = useAppData();
  const { openShare } = useUi();
  const [menu, setMenu] = useState<MenuTarget | null>(null);
  // Check-ins zum selben Spiel ergeben einen Beitrag, an der Stelle des jüngsten
  const groups = new Map<string, CheckInItem[]>();
  const entries: (ReportItem | CheckInItem[])[] = [];
  for (const item of items) {
    if (item.kind === "report") entries.push(item);
    else {
      const group = groups.get(item.info.match.id);
      if (group) group.push(item);
      else {
        const fresh = [item];
        groups.set(item.info.match.id, fresh);
        entries.push(fresh);
      }
    }
  }
  return (
    <>
    <ul className="mt-3">
      {entries.map((item) =>
        !Array.isArray(item) ? (
          <ReportPost
            key={`report-${item.info.match.id}`}
            item={item}
            me={world.me}
            highlights={item.info.reports.flatMap((entry) => {
              const who =
                item.info.reports.length > 1
                  ? `${entry.user.id === world.me.id ? "Du" : firstName(entry.user)}: `
                  : "";
              return reportHighlights(world, entry).map(
                (label) => who + label,
              );
            }).concat(
              item.info.reports.flatMap((entry) => {
                const milestone = sharedMilestone(world, item.info, entry.user, now());
                return milestone ? [milestone] : [];
              }),
            )}
            onOpen={() => onOpenMatch(item.info.match.id)}
            onApplause={(on) => setApplause(item.info.match.id, on)}
            onShare={() => openShare(item.info.match.id)}
            onMenu={setMenu}
          />
        ) : (
          <Post
            key={`fans-${item[0].info.match.id}`}
            items={item}
            me={world.me}
            onOpen={() => onOpenMatch(item[0].info.match.id)}
            onMenu={setMenu}
          />
        ),
      )}
    </ul>
      <CardMenu target={menu} onClose={() => setMenu(null)} />
    </>
  );
}

/** «Seit gestern: 7 Applaus, 2 Kommentare, 3 Resultate» */
function SinceLine({ news, at }: { news: SinceLast; at: Date }) {
  const today = startOfDay(at).getTime();
  const day = startOfDay(news.since).getTime();
  const when =
    day === today
      ? `Seit ${formatTime(news.since)}`
      : day === addDays(startOfDay(at), -1).getTime()
        ? "Seit gestern"
        : `Seit ${formatDateShort(news.since)}`;
  const parts = [
    news.applause > 0 ? `${news.applause} Applaus` : "",
    news.comments > 0 ? plural(news.comments, "Kommentar", "Kommentare") : "",
    news.results > 0 ? plural(news.results, "Resultat", "Resultate") : "",
  ].filter(Boolean);
  return (
    <p className="t-meta px-4 pt-3 text-ink-2">
      <span className="font-semibold text-ink">{when}:</span> {join(parts)}
    </p>
  );
}

export function CrewScreen() {
  const { world, answerTeamInvite, setPlaying } = useAppData();
  const { openMatch, openReport, openFriends, openSearch, openTour, openShare } = useUi();
  const [teamId, setTeamId] = useState<string | null>(null);
  const [storyDone, setStoryDone] = useState(readStoryDone);
  const [shown, setShown] = useState(PAGE);
  const sentinel = useRef<HTMLDivElement>(null);
  const at = now();
  const [skipVersion, setSkipVersion] = useState(0);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const skipped = useMemo(() => readSkipped(), [skipVersion]);
  const pending = pendingReport(world, at, skipped);
  const teamInvites = world.teamInvites.flatMap((invite) => {
    if (invite.toUserId !== world.me.id || invite.status !== "open") return [];
    const team = world.teams.find((t) => t.id === invite.teamId);
    const from = world.friends.find((u) => u.id === invite.fromUserId);
    const league = team && world.leagues.find((l) => l.id === team.leagueId);
    return team && from && league ? [{ team, from, league }] : [];
  });
  const today = useMemo(() => startOfDay(now()), []);
  const tomorrow = addDays(today, 1);
  const startSteps = useStartSteps(world);
  // Letzter Besuch: einmal beim Öffnen lesen, dann für das nächste Mal festhalten
  const [visit] = useState(() => readVisit());
  const news = sinceLast(world, visit);
  useEffect(() => {
    const timer = window.setTimeout(() => writeVisit(world, now()), 3000);
    return () => window.clearTimeout(timer);
  }, [world]);

  // Teams, in denen auch Freunde spielen, dienen als Filter
  const circles = world.myTeams.filter((team) =>
    world.friends.some((u) => u.teamIds.includes(team.id)),
  );
  const active = circles.some((t) => t.id === teamId) ? teamId : null;
  const inCircle = (user: User) => !active || user.teamIds.includes(active);

  // Wer spielt: angemeldet mit «Ich spiele heute» oder aus dem Kader eines Teams
  const players = (info: MatchInfo) =>
    [...info.playing, ...info.friendsPlaying].filter(
      (u, i, all) =>
        all.findIndex((v) => v.id === u.id) === i &&
        (u.id === world.me.id || inCircle(u)),
    );

  const live = world.matches.flatMap((info) => {
    if (info.start > at || isOver(info, at)) return [];
    const playing = players(info);
    const watching = info.friendsCheckedIn.filter(
      (u) => inCircle(u) && !playing.some((p) => p.id === u.id),
    );
    return playing.length + watching.length > 0
      ? [{ info, playing, watching }]
      : [];
  });
  const ahead = world.matches
    .filter(
      (info) =>
        info.start > at &&
        (info.iPlay ||
          players(info).length > 0 ||
          info.friendsGoing.some(inCircle)),
    )
    .sort((a, b) => a.start.getTime() - b.start.getTime());
  const todayList = ahead.filter((info) => info.start < tomorrow);
  const weekEnd = addDays(today, 8);
  const week = ahead.filter(
    (info) => info.start >= tomorrow && info.start < weekEnd,
  );
  const feed = world.feed.filter((item) =>
    item.kind === "report"
      ? item.info.reports.some(
          (r) => r.user.id === world.me.id || inCircle(r.user),
        )
      : item.user.id === world.me.id || inCircle(item.user),
  );

  // Endlos: beim Erreichen des Endes kommen die nächsten 20 dazu
  const more = shown < feed.length;
  useEffect(() => {
    const el = sentinel.current;
    if (!el || !more) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) setShown((n) => n + PAGE);
      },
      { rootMargin: "600px 0px" },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [more, shown]);

  // Mein Spiel heute, das ich noch nicht angekündigt habe
  const gameDay = world.matches.find(
    (info) =>
      info.ownMatch &&
      !info.iPlay &&
      !info.myReport &&
      info.start >= today &&
      info.start < tomorrow &&
      !isOver(info, at),
  );
  const myTeam = (info: MatchInfo) =>
    world.myTeams.find((t) => t.id === info.home.id || t.id === info.away.id);

  const requests = world.friendRequests.incoming.length;
  const weekend = active === null ? crewWeekend(world, at) : null;
  // Was ich vorhabe: als Spieler (Team oder angesagt) und als Fan, noch nicht vorbei
  const planned = upcomingEntries(world, at);
  const playCount = planned.filter((e) => e.role === "play").length;
  const watchCount = planned.length - playCount;
  const myPlan = (info: MatchInfo) =>
    world.plans.find(
      (p) => p.info.match.id === info.match.id && (p.mine === "organizer" || p.mine === "going"),
    );
  // Nächstes eigenes Spiel als Story zeigen: so erfahren Freunde ausserhalb der App davon
  const nextOwn = gameDay
    ? undefined
    : world.matches
        .filter((info) => info.ownMatch && info.start > at && info.start < addDays(today, 15) && !storyDone.includes(info.match.id))
        .sort((a, b) => a.start.getTime() - b.start.getTime())[0];
  const doneStory = (id: string) => setStoryDone(writeStoryDone(id));
  const banners = [
    ...(gameDay
      ? [
          <Banner
            key="game-day"
            dark
            title={`Heute spielst du, ${formatTime(gameDay.start)}`}
            meta={`${gameDay.home.name} gegen ${gameDay.away.name}, ${gameDay.venue.name}`}
          >
            <button
              type="button"
              onClick={() =>
                setPlaying(gameDay.match.id, myTeam(gameDay)?.id ?? null, true)
              }
              className="t-body-strong flex h-13 items-center gap-2 rounded-full bg-gold px-5 text-ink active:opacity-80"
            >
              <TShirt size={20} weight="fill" aria-hidden />
              Spiel ankündigen
            </button>
          </Banner>,
        ]
      : []),
    ...(pending
      ? [
          <Banner
            key="report"
            title="Wie ist es ausgegangen?"
            meta={`${pending.home.name} gegen ${pending.away.name}, ${formatDateShort(pending.start)}`}
          >
            <Button variant="primary" onClick={() => openReport(pending.match.id)}>
              Resultat posten
            </Button>
            <Button
              variant="secondary"
              onClick={() => {
                addSkipped(pending.match.id);
                setSkipVersion((n) => n + 1);
              }}
            >
              War nicht dabei
            </Button>
          </Banner>,
        ]
      : []),
    ...teamInvites.map(({ team, from, league }) => (
      <Banner
        key={`team-${team.id}`}
        title={`${firstName(from)} holt dich ins Team`}
        meta={[[team.name, team.label].filter(Boolean).join(" "), leagueName(league)].filter(Boolean).join(", ")}
      >
        <Button variant="primary" onClick={() => answerTeamInvite(team.id, true)}>
          Ich spiele hier
        </Button>
        <Button variant="secondary" onClick={() => answerTeamInvite(team.id, false)}>
          Nein
        </Button>
      </Banner>
    )),
    ...(nextOwn
      ? [
          <Banner
            key="story"
            title="Zeig deinen Freunden, wann du spielst"
            meta={`${nextOwn.home.name} gegen ${nextOwn.away.name}, ${formatDateShort(nextOwn.start)}`}
          >
            <Button
              variant="primary"
              onClick={() => {
                doneStory(nextOwn.match.id);
                openShare(nextOwn.match.id);
              }}
            >
              Als Story teilen
            </Button>
            <Button variant="secondary" onClick={() => doneStory(nextOwn.match.id)}>
              Später
            </Button>
          </Banner>,
        ]
      : []),
  ].slice(0, 2);

  return (
    <Screen
      title="Home"
      action={
        <div className="flex items-center gap-1">
          <button
            type="button"
            aria-label={
              requests > 0
                ? `Freunde: ${requests} ${requests === 1 ? "Anfrage" : "Anfragen"}`
                : "Freunde ansehen und einladen"
            }
            onClick={openFriends}
            className="relative -mr-2 grid size-11 place-items-center rounded-full active:bg-surface"
          >
            <UserPlus size={24} aria-hidden />
            {requests > 0 && (
              <span aria-hidden className="t-caption tabular absolute right-0.5 top-0.5 grid h-5 min-w-5 place-items-center rounded-full bg-gold px-1 font-semibold text-ink">
                {requests}
              </span>
            )}
          </button>
          <button
            type="button"
            aria-label="Wie Sportwithme funktioniert"
            onClick={openTour}
            className="-mr-2 grid size-11 place-items-center rounded-full active:bg-surface"
          >
            <Question size={24} aria-hidden />
          </button>
          <button
            type="button"
            aria-label="Personen, Teams und Vereine suchen"
            onClick={openSearch}
            className="-mr-2 grid size-11 place-items-center rounded-full active:bg-surface"
          >
            <MagnifyingGlass size={24} aria-hidden />
          </button>
        </div>
      }
    >
      {circles.length > 0 && (
        <div className="no-scrollbar mt-4 flex gap-2 overflow-x-auto px-4 py-1">
          <Chip
            active={active === null}
            onToggle={() => {
              setTeamId(null);
              setShown(PAGE);
            }}
          >
            Alle
          </Chip>
          {circles.map((team) => (
            <Chip
              key={team.id}
              active={active === team.id}
              onToggle={() => {
                setTeamId(team.id);
                setShown(PAGE);
              }}
            >
              {[team.name, team.label].filter(Boolean).join(" ")}
            </Chip>
          ))}
        </div>
      )}

      {news && <SinceLine news={news} at={at} />}
      {/* Einladungen zuerst: sie brauchen eine Antwort, und das vor dem Spiel */}
      <Invitations className="mt-4" />
      {startSteps && <StartSteps steps={startSteps} />}
      {banners}

      {planned.length > 0 && (
        <section aria-labelledby="planned-title">
          <h2 id="planned-title" className="t-title mt-6 flex items-baseline justify-between px-5">
            Dein Kalender
            <span className="t-meta text-ink-2">
              {[playCount ? `${playCount} als Spieler` : "", watchCount ? `${watchCount} als Fan` : ""].filter(Boolean).join(", ")}
            </span>
          </h2>
          <div className="card mx-4 mt-2 divide-y divide-line overflow-hidden">
            {planned.slice(0, 3).map((e) => (
              <PlannedRow
                key={e.info.match.id}
                info={e.info}
                role={e.role}
                plan={myPlan(e.info)}
                today={today}
                onOpen={() => openMatch(e.info.match.id)}
              />
            ))}
            <button
              type="button"
              onClick={() => showSpiele("kalender")}
              className="t-body-strong flex h-12 w-full items-center justify-between px-4 active:bg-surface"
            >
              {planned.length > 3 ? `Alle ${planned.length} im Kalender` : "Zum Kalender"}
              <CaretRight size={16} aria-hidden className="text-ink-3" />
            </button>
          </div>
        </section>
      )}

      {live.length > 0 && (
        <>
          <Heading>Live</Heading>
          <ul className="no-scrollbar mt-2 flex gap-3 overflow-x-auto px-4 pb-1">
            {live.map(({ info, playing, watching }) => (
              <LiveCard
                key={info.match.id}
                info={info}
                playing={playing}
                watching={watching}
                me={world.me}
              />
            ))}
          </ul>
        </>
      )}

      {world.friends.length === 0 && !startSteps ? (
        <div className="card mx-4 mt-4 p-4 text-center">
          <Art name="leer-freunde" className="h-40 w-auto" />
          <p className="t-body mt-3">
            Lade dein Team und deine Freunde ein, dann siehst du hier, wann sie
            spielen und wie es lief.
          </p>
          <Button variant="primary" className="mt-3" onClick={openFriends}>
            Freunde einladen
          </Button>
        </div>
      ) : (
        <>
          <UpcomingLink
            today={todayList}
            week={[...todayList, ...week]}
            next={ahead[0]}
            names={(info) =>
              [...players(info), ...info.friendsGoing.filter(inCircle)].filter(
                (u) => u.id !== world.me.id,
              )
            }
            todayDate={today}
          />

          <Heading>Resultate</Heading>
          {weekend && (
            <p className="card mx-4 mt-2 p-4">
              <span className="t-body-strong block">Euer Wochenende</span>
              <span className="t-meta block text-ink-2">
                {join(
                  [
                    weekend.games > 0 ? plural(weekend.games, "Spiel", "Spiele") : "",
                    weekend.games > 0 ? plural(weekend.wins, "Sieg", "Siege") : "",
                    weekend.watched > 0 ? `${weekend.watched} Mal zugeschaut` : "",
                    weekend.star ? weekend.star : "",
                  ].filter(Boolean),
                )}
              </span>
            </p>
          )}
          {feed.length === 0 && (
            <p className="t-meta mt-1 px-5 text-ink-2">
              Noch keine Resultate und Check-ins.
            </p>
          )}
        </>
      )}
      <FeedPosts items={feed.slice(0, shown)} onOpenMatch={openMatch} />
      {more ? (
        <div ref={sentinel} className="t-meta flex h-16 items-center justify-center text-ink-2">
          Lädt weitere Beiträge
        </div>
      ) : (
        feed.length > PAGE && (
          <p className="t-meta py-6 text-center text-ink-2">
            Das war alles.
          </p>
        )
      )}
      <div className="h-8" />
    </Screen>
  );
}
