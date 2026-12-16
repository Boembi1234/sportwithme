import {
  Binoculars,
  CaretLeft,
  CaretRight,
  Buildings,
  MapTrifold,
  Medal,
  TShirt,
  Trophy,
  UserPlus,
  type Icon,
} from "@phosphor-icons/react";
import { useMemo, useRef, useState } from "react";
import { now } from "../domain/clock";
import {
  addDays,
  formatDateShort,
  formatDayHeading,
  formatTime,
  startOfDay,
} from "../domain/dates";
import type { ScoreKey } from "../domain/scoring";
import type { User } from "../domain/types";
import {
  isOver,
  outcome,
  pendingReport,
  reportHighlights,
} from "../domain/reports";
import type { CheckInItem, MatchInfo, ReportItem } from "../domain/world";
import { StartSteps, useStartSteps } from "../ui/StartSteps";
import { useAppData } from "../state/AppData";
import { useUi } from "../state/Ui";
import { Avatar, AvatarStack } from "../ui/Avatar";
import { Button } from "../ui/Button";
import { Chip } from "../ui/Chip";
import { MatchRow } from "../ui/MatchRow";
import {
  ApplauseButton,
  ReportNotes,
  ReportPhotos,
  ReportStats,
} from "../ui/ReportBody";
import { scoreLabel } from "../ui/ScoreBreakdown";
import { ProfileButton } from "../ui/ProfileButton";
import { VenueMap } from "../ui/VenueMap";
import { Screen } from "../ui/Screen";
import { PlanCard } from "./Plan";
import { SportIcon } from "../ui/SportIcon";
import { Stamp } from "../ui/Stamp";

const BONUS_KEYS: ScoreKey[] = [
  "newVenue",
  "newLeague",
  "newCanton",
  "newSport",
];

function join(parts: string[]) {
  if (parts.length <= 1) return parts.join("");
  return `${parts.slice(0, -1).join(", ")} und ${parts[parts.length - 1]}`;
}

const firstName = (user: User) => user.name.split(" ")[0];

type Tone = "win" | "loss" | "draw" | "fan" | "neutral";

const VEIL: Record<Tone, string> = {
  win: "from-win via-win/80 from-45% via-75%",
  loss: "from-loss via-loss/80 from-45% via-75%",
  draw: "from-draw via-draw/80 from-45% via-75%",
  fan: "from-fan via-fan/80 from-45% via-75%",
  neutral: "from-ink/80 via-ink/50 from-45% via-75%",
};
const TEXT: Record<Tone, string> = {
  win: "text-win",
  loss: "text-loss",
  draw: "text-draw",
  fan: "text-fan",
  neutral: "text-ink-2",
};
const BG: Record<Tone, string> = {
  win: "bg-win",
  loss: "bg-loss",
  draw: "bg-draw",
  fan: "bg-fan",
  neutral: "bg-ink",
};

/** Teams und Resultat unten im Bild, auf einem Schleier in der Farbe des Beitrags */
function ScoreOverlay({
  info,
  tone,
  label,
}: {
  info: MatchInfo;
  tone: Tone;
  label?: string;
}) {
  const r = info.result;
  const rows = [
    { team: info.home, score: r?.home, other: r?.away },
    { team: info.away, score: r?.away, other: r?.home },
  ];
  return (
    <span
      aria-label={
        r
          ? `${info.home.name} ${r.home}, ${info.away.name} ${r.away}`
          : `${info.home.name} gegen ${info.away.name}`
      }
      className={[
        "pointer-events-none absolute inset-x-0 bottom-0 block bg-gradient-to-t to-transparent px-4 pb-3 pt-10 text-paper",
        VEIL[tone],
      ].join(" ")}
    >
      {label && (
        <span
          aria-hidden
          className="t-caption mb-1 inline-flex h-6 items-center rounded-sm bg-paper px-2 font-semibold text-ink"
        >
          {label}
        </span>
      )}
      {rows.map(({ team, score, other }) => {
        const lost =
          score !== undefined && other !== undefined && score < other;
        return (
          <span
            key={team.id}
            aria-hidden
            className={[
              "flex items-baseline justify-between gap-4",
              lost ? "opacity-75" : "",
            ].join(" ")}
          >
            <span className="t-title min-w-0 truncate">{team.name}</span>
            {score !== undefined && (
              <span className="t-numeral tabular leading-none">{score}</span>
            )}
          </span>
        );
      })}
    </span>
  );
}

const BONUS_ICON: Partial<Record<ScoreKey, Icon>> = {
  newVenue: Buildings,
  newLeague: Trophy,
  newCanton: MapTrifold,
  newSport: Medal,
};

/** Kopf jeder Karte: wer, in welcher Rolle (Farbe und Icon), wie viele Punkte */
function CardHead({
  people,
  name,
  role,
  tone,
  when,
  points,
}: {
  people: User[];
  name: string;
  role: "played" | "watched";
  tone: Tone;
  when: Date;
  points?: number;
}) {
  const RoleIcon = role === "played" ? TShirt : Binoculars;
  return (
    <span className="flex items-center gap-3 px-4 py-3">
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
      {points !== undefined && points > 0 && (
        <span className="t-title tabular">+{points}</span>
      )}
    </span>
  );
}

/** Eine Zeile unter dem Bild: Sportart, Liga, Bonus-Icons, wer noch da war */
function CardFoot({
  info,
  bonuses,
  others,
}: {
  info: MatchInfo;
  bonuses: { key: ScoreKey; points: number }[];
  others: User[];
}) {
  return (
    <span className="flex h-11 items-center gap-3 px-4">
      <SportIcon
        sport={info.sport}
        size={20}
        aria-hidden
        className="shrink-0 text-ink-2"
      />
      <span className="t-meta min-w-0 truncate text-ink-2">
        {info.league.name}
      </span>
      {bonuses.map((line) => {
        const Glyph = BONUS_ICON[line.key] ?? Medal;
        return (
          <span
            key={line.key}
            aria-label={`${scoreLabel(line.key, info)} +${line.points}`}
            className="t-caption tabular flex shrink-0 items-center gap-1 font-semibold"
          >
            <Glyph size={16} weight="fill" aria-hidden />+{line.points}
          </span>
        );
      })}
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

function Post({
  item,
  me,
  onOpen,
}: {
  item: CheckInItem;
  me: User;
  onOpen(): void;
}) {
  const isMe = item.user.id === me.id;
  const { info, score } = item;
  const bonuses = score.lines.filter((l) => BONUS_KEYS.includes(l.key));
  // Wer noch dort war: wer spielte und wer mit zuschaute
  const others = [
    ...info.friendsPlaying.filter((u) => u.id !== item.user.id),
    ...item.companions,
  ];

  return (
    <li className="border-b-8 border-surface">
      <button
        type="button"
        onClick={onOpen}
        className="block w-full text-left active:bg-surface"
      >
        <CardHead
          people={[item.user]}
          name={isMe ? "Du" : item.user.name}
          role="watched"
          tone="fan"
          when={item.at}
          points={score.total}
        />
        {item.photo ? (
          <span className="relative block">
            <img
              src={item.photo}
              alt={`Foto von ${isMe ? "dir" : firstName(item.user)} bei ${info.home.name} gegen ${info.away.name}`}
              loading="lazy"
              className="block aspect-[4/3] w-full bg-surface object-cover"
            />
            <PostStamp info={info} mine={isMe} />
            <ScoreOverlay info={info} tone="fan" />
          </span>
        ) : (
          <VenueMap venue={info.venue} flush>
            <PostStamp info={info} mine={isMe} />
            <ScoreOverlay info={info} tone="fan" />
          </VenueMap>
        )}
        {item.note && (
          <span className="t-body-strong block px-4 pt-3">{item.note}</span>
        )}
        <CardFoot info={info} bonuses={bonuses} others={others} />
      </button>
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
}: {
  item: ReportItem;
  me: User;
  highlights: string[];
  onOpen(): void;
  onApplause(on: boolean): void;
  onShare(): void;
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

  return (
    <li className="border-b-8 border-surface">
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
        {info.reports.some((r) => r.photo) ? (
          <span className="relative block px-4">
            <ReportPhotos info={info} me={me} />
            <ScoreOverlay info={info} tone={tone} label={label} />
          </span>
        ) : (
          <VenueMap venue={info.venue} flush>
            <ScoreOverlay info={info} tone={tone} label={label} />
          </VenueMap>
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
        <CardFoot info={info} bonuses={[]} others={others} />
      </button>
      <div className="px-4 pb-1">
        <ApplauseButton info={info} onToggle={onApplause} onShare={onShare} />
      </div>
    </li>
  );
}

const WEEK_SHOWN = 4;
/** Beiträge pro Seite der Aktivität */
const PAGE = 8;

/** Überschrift eines Abschnitts im Crew-Screen */
function Heading({ children }: { children: string }) {
  return <h2 className="t-title mt-8 px-4">{children}</h2>;
}

/** Startscreen: wer aus der Crew gerade wo ist, was ansteht und was passiert ist */
export function CrewScreen() {
  const { world, setApplause, answerTeamInvite } = useAppData();
  const { openMatch, openReport, openShare, openFriend, openFriends } = useUi();
  const [teamId, setTeamId] = useState<string | null>(null);
  const [allWeek, setAllWeek] = useState(false);
  const [page, setPage] = useState(0);
  const feedTop = useRef<HTMLDivElement>(null);
  const at = now();
  const pending = pendingReport(world, at);
  const teamInvites = world.teamInvites.flatMap((invite) => {
    if (invite.toUserId !== world.me.id || invite.status !== "open") return [];
    const team = world.teams.find((t) => t.id === invite.teamId);
    const from = world.friends.find((u) => u.id === invite.fromUserId);
    const league = team && world.leagues.find((l) => l.id === team.leagueId);
    return team && from && league ? [{ team, from, league }] : [];
  });
  const today = useMemo(() => startOfDay(now()), []);
  const startSteps = useStartSteps(world);

  // Teams, in denen auch Freunde spielen, dienen als Filter
  const circles = world.myTeams.filter((team) =>
    world.friends.some((u) => u.teamIds.includes(team.id)),
  );
  const active = circles.some((t) => t.id === teamId) ? teamId : null;
  const inCircle = (user: User) => !active || user.teamIds.includes(active);
  const people = world.ranking.filter(
    (s) =>
      s.user.id === world.me.id ||
      (world.friends.some((u) => u.id === s.user.id) && inCircle(s.user)),
  );

  const live = world.matches.flatMap((info) => {
    if (info.start > at || isOver(info, at)) return [];
    const playing = info.friendsPlaying.filter(inCircle);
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
        (info.friendsPlaying.some(inCircle) ||
          info.friendsGoing.some(inCircle)),
    )
    .sort((a, b) => a.start.getTime() - b.start.getTime());
  const weekEnd = addDays(today, 7);
  const week = ahead.filter((info) => info.start < weekEnd);
  const feed = world.feed.filter((item) =>
    item.kind === "report"
      ? item.info.reports.some(
          (r) => r.user.id === world.me.id || inCircle(r.user),
        )
      : item.user.id === world.me.id || inCircle(item.user),
  );
  const liveIds = new Set(
    live.flatMap(({ playing, watching }) =>
      [...playing, ...watching].map((u) => u.id),
    ),
  );
  if (world.matches.some((i) => i.iCheckedIn && live.some((l) => l.info === i)))
    liveIds.add(world.me.id);
  const verb = (n: number, one: string, many: string) => (n === 1 ? one : many);

  // Seitenweise statt endlos: der Feed hat ein Ende pro Seite
  const pages = Math.max(1, Math.ceil(feed.length / PAGE));
  const safePage = Math.min(page, pages - 1);
  function goTo(next: number) {
    setPage(next);
    const reduced = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    feedTop.current?.scrollIntoView({ behavior: reduced ? "auto" : "smooth" });
  }

  return (
    <Screen
      title="Crew"
      action={
        <div className="flex items-center gap-1">
          <button
            type="button"
            aria-label="Crew verwalten und Freunde einladen"
            onClick={openFriends}
            className="-mr-2 grid size-11 place-items-center rounded-full active:bg-surface"
          >
            <UserPlus size={24} aria-hidden />
          </button>
          <ProfileButton />
        </div>
      }
    >
      {circles.length > 0 && (
        <div className="no-scrollbar mt-4 flex gap-2 overflow-x-auto px-4 py-1">
          <Chip
            active={active === null}
            onToggle={() => {
              setTeamId(null);
              setPage(0);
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
                setPage(0);
              }}
            >
              {[team.name, team.label].filter(Boolean).join(" ")}
            </Chip>
          ))}
        </div>
      )}

      {startSteps && <StartSteps steps={startSteps} />}

      {world.friends.length === 0 ? (
        startSteps ? null : <div className="mt-6 px-4">
          <p className="t-body">
            Deine Crew ist noch leer. Lade Freunde ein, dann siehst du hier, wo
            sie spielen und zuschauen.
          </p>
          <Button variant="primary" className="mt-3" onClick={openFriends}>
            Freunde einladen
          </Button>
        </div>
      ) : (
        <ul
          aria-label="Crew nach Punkten"
          className="no-scrollbar mt-4 flex gap-1 overflow-x-auto px-2"
        >
          {[...people]
            .sort(
              (a, b) =>
                Number(liveIds.has(b.user.id)) - Number(liveIds.has(a.user.id)),
            )
            .map(({ user, points }) => {
              const isMe = user.id === world.me.id;
              const onAir = liveIds.has(user.id);
              const body = (
                <>
                  {/* Roter Ring: gerade in einer Halle, wie bei Stories */}
                  <span
                    className={[
                      "grid size-12 place-items-center rounded-full",
                      onAir ? "ring-2 ring-accent" : "",
                    ].join(" ")}
                  >
                    <Avatar user={user} />
                  </span>
                  <span className="t-meta-strong mt-1 block w-full truncate">
                    {isMe ? "Du" : firstName(user)}
                  </span>
                  <span
                    className={[
                      "t-caption tabular block",
                      onAir ? "font-semibold text-accent" : "text-ink-2",
                    ].join(" ")}
                  >
                    {onAir ? "live" : points}
                  </span>
                </>
              );
              return (
                <li key={user.id} className="w-16 shrink-0">
                  {isMe ? (
                    <span className="flex flex-col items-center py-1 text-center">
                      {body}
                    </span>
                  ) : (
                    <button
                      type="button"
                      aria-label={`${user.name}, ${onAir ? "gerade live, " : ""}${points} Punkte, Profil öffnen`}
                      onClick={() => openFriend(user.id)}
                      className="flex w-full flex-col items-center rounded-md py-1 text-center active:bg-surface"
                    >
                      {body}
                    </button>
                  )}
                </li>
              );
            })}
        </ul>
      )}

      {teamInvites.map(({ team, from, league }) => (
        <div key={team.id} className="mt-3 border-b border-line px-4 pb-4">
          <div className="flex items-center gap-3">
            <Avatar user={from} />
            <span className="min-w-0 flex-1">
              <span className="t-body-strong block truncate">
                {firstName(from)} holt dich ins Team
              </span>
              <span className="t-meta block truncate text-ink-2">
                {[team.name, team.label].filter(Boolean).join(" ")}
              </span>
              <span className="t-meta flex items-center gap-1 truncate text-ink-2">
                <SportIcon sport={league.sport} size={16} aria-hidden />
                {league.name}
              </span>
            </span>
          </div>
          <div className="mt-3 flex gap-2">
            <Button
              variant="selected"
              onClick={() => answerTeamInvite(team.id, true)}
            >
              Ich spiele hier
            </Button>
            <Button
              variant="secondary"
              onClick={() => answerTeamInvite(team.id, false)}
            >
              Nein
            </Button>
          </div>
        </div>
      ))}
      {pending && (
        <div className="mt-3 border-b border-line px-4 pb-4">
          <p className="t-body-strong">Dein Spiel ist vorbei</p>
          <p className="t-meta text-ink-2">
            {pending.home.name} gegen {pending.away.name},{" "}
            {formatDateShort(pending.start)}
          </p>
          <Button
            variant="secondary"
            className="mt-3"
            onClick={() => openReport(pending.match.id)}
          >
            Spielbericht schreiben
          </Button>
        </div>
      )}
      {world.plans
        .filter((plan) => plan.mine === "open")
        .map((plan) => (
          <PlanCard
            key={`${plan.organizer.id}-${plan.info.match.id}`}
            plan={plan}
          />
        ))}

      {world.friends.length > 0 && (
        <>
          <Heading>Jetzt</Heading>
          {live.length === 0 ? (
            <p className="t-meta mt-1 px-4 text-ink-2">
              Gerade spielt niemand und niemand schaut zu.
              {ahead[0]
                ? ` Als Nächstes: ${formatDayHeading(ahead[0].start, today)}, ${formatTime(ahead[0].start)}.`
                : ""}
            </p>
          ) : (
            <ul className="mt-1">
              {live.map(({ info, playing, watching }) => (
                <li key={info.match.id}>
                  <button
                    type="button"
                    onClick={() => openMatch(info.match.id)}
                    className="flex w-full items-center gap-3 border-b border-line px-4 py-3 text-left active:bg-surface"
                  >
                    <AvatarStack
                      people={[
                        ...playing.map((user) => ({ user, playing: true })),
                        ...watching.map((user) => ({ user, playing: false })),
                      ]}
                    />
                    <span className="min-w-0 flex-1">
                      <span className="t-body-strong block truncate">
                        {[
                          playing.length
                            ? `${join(playing.map(firstName))} ${verb(playing.length, "spielt", "spielen")}`
                            : "",
                          watching.length
                            ? `${join(watching.map(firstName))} ${verb(watching.length, "schaut zu", "schauen zu")}`
                            : "",
                        ]
                          .filter(Boolean)
                          .join(", ")}
                      </span>
                      <span className="t-meta block truncate text-ink-2">
                        {info.home.name} gegen {info.away.name}
                      </span>
                      <span className="t-meta flex items-center gap-1 truncate text-ink-2">
                        <SportIcon
                          sport={info.sport}
                          size={16}
                          aria-hidden
                          className="shrink-0"
                        />
                        <span className="truncate">
                          {info.venue.name}, seit {formatTime(info.start)}
                        </span>
                      </span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}

          <Heading>Diese Woche</Heading>
          {week.length === 0 ? (
            <p className="t-meta mt-1 px-4 text-ink-2">
              In den nächsten 7 Tagen spielt niemand aus deiner Crew, und
              niemand hat ein Spiel vorgemerkt.
            </p>
          ) : (
            <>
              {(allWeek ? week : week.slice(0, WEEK_SHOWN)).map((info) => (
                <MatchRow
                  key={info.match.id}
                  info={info}
                  detailed
                  showDate
                  onSelect={() => openMatch(info.match.id)}
                />
              ))}
              {week.length > WEEK_SHOWN && !allWeek && (
                <button
                  type="button"
                  className="t-meta-strong flex h-11 items-center px-4"
                  onClick={() => setAllWeek(true)}
                >
                  Alle {week.length} Spiele zeigen
                </button>
              )}
            </>
          )}

          <div ref={feedTop} className="scroll-mt-2" />
          <Heading>Aktivität</Heading>
          {feed.length === 0 && (
            <p className="t-meta mt-1 px-4 text-ink-2">
              Noch keine Check-ins und Spielberichte.
            </p>
          )}
        </>
      )}
      <ul className="mt-2">
        {feed.slice(safePage * PAGE, safePage * PAGE + PAGE).map((item) =>
          item.kind === "report" ? (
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
              })}
              onOpen={() => openMatch(item.info.match.id)}
              onApplause={(on) => setApplause(item.info.match.id, on)}
              onShare={() => openShare(item.info.match.id)}
            />
          ) : (
            <Post
              key={`${item.user.id}-${item.info.match.id}`}
              item={item}
              me={world.me}
              onOpen={() => openMatch(item.info.match.id)}
            />
          ),
        )}
      </ul>
      {pages > 1 && (
        <nav
          aria-label="Seiten der Aktivität"
          className="flex items-center justify-between gap-2 px-4 pt-2"
        >
          <button
            type="button"
            disabled={safePage === 0}
            onClick={() => goTo(safePage - 1)}
            className="t-body-strong flex h-11 items-center gap-1 rounded-full px-3 active:bg-surface disabled:text-ink-3"
          >
            <CaretLeft size={20} aria-hidden />
            Neuere
          </button>
          <span className="t-meta tabular text-ink-2">
            Seite {safePage + 1} von {pages}
          </span>
          <button
            type="button"
            disabled={safePage === pages - 1}
            onClick={() => goTo(safePage + 1)}
            className="t-body-strong flex h-11 items-center gap-1 rounded-full px-3 active:bg-surface disabled:text-ink-3"
          >
            Ältere
            <CaretRight size={20} aria-hidden />
          </button>
        </nav>
      )}
      <div className="h-8" />
    </Screen>
  );
}
