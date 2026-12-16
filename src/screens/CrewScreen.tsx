import { Medal, UserPlus } from "@phosphor-icons/react";
import { useMemo, useState } from "react";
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
import { useAppData } from "../state/AppData";
import { useUi } from "../state/Ui";
import { Avatar, AvatarStack } from "../ui/Avatar";
import { BonusTag } from "../ui/BonusTag";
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
import { TeamBadge } from "../ui/TeamBadge";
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

/** "Sara spielte. Mit dir und Nina." */
function context(item: CheckInItem, me: User): string {
  const parts: string[] = [];
  const players = item.info.friendsPlaying
    .filter((u) => u.id !== item.user.id)
    .map(firstName);
  if (players.length > 0)
    parts.push(
      `${join(players)} ${players.length === 1 ? "spielte" : "spielten"}.`,
    );
  const others = item.companions.filter((u) => u.id !== me.id).map(firstName);
  const withMe = item.companions.some((u) => u.id === me.id);
  if (withMe || others.length > 0)
    parts.push(`Mit ${join([...(withMe ? ["dir"] : []), ...others])}.`);
  return parts.join(" ");
}

/** Resultat gross über dem Bild, auf einem Schleier von unten */
function ScoreOverlay({ info }: { info: MatchInfo }) {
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
      className="pointer-events-none absolute inset-x-0 bottom-0 block bg-gradient-to-t from-accent via-accent/75 to-transparent px-4 pb-3 pt-16 text-paper"
    >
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
  const note = context(item, me);
  const { info, score } = item;
  const bonuses = score.lines.filter((l) => BONUS_KEYS.includes(l.key));

  return (
    <li className="relative after:absolute after:inset-x-0 after:bottom-0 after:h-px after:bg-line last:after:hidden">
      <button
        type="button"
        onClick={onOpen}
        className="block w-full px-4 py-4 text-left active:bg-surface"
      >
        <span className="flex items-center gap-3">
          <Avatar user={item.user} />
          <span className="min-w-0 flex-1">
            <span className="t-body-strong block truncate">
              {isMe ? "Du" : item.user.name}
            </span>
            <span className="t-meta block text-ink-2">
              {formatDateShort(item.at)}, {formatTime(item.at)}
            </span>
          </span>
          {score.total > 0 && (
            <span
              className={["t-title tabular", isMe ? "text-accent" : ""].join(
                " ",
              )}
            >
              +{score.total}
            </span>
          )}
        </span>

        {item.photo ? (
          <span className="relative -mx-4 mt-3 block">
            <img
              src={item.photo}
              alt={`Foto von ${isMe ? "dir" : firstName(item.user)} bei ${info.home.name} gegen ${info.away.name}`}
              loading="lazy"
              className="block aspect-[4/3] w-full bg-surface object-cover"
            />
            <PostStamp info={info} mine={isMe} />
            <ScoreOverlay info={info} />
          </span>
        ) : (
          <VenueMap venue={info.venue}>
            <PostStamp info={info} mine={isMe} />
            <ScoreOverlay info={info} />
          </VenueMap>
        )}

        {item.note && (
          <span className="t-body-strong mt-4 block">{item.note}</span>
        )}
        <Scoreboard info={info} hideScore />

        {note && <span className="t-meta mt-2 block">{note}</span>}

        {bonuses.length > 0 && (
          <span className="mt-3 flex flex-wrap gap-2">
            {bonuses.map((line) => (
              <BonusTag
                key={line.key}
                label={scoreLabel(line.key, info)}
                points={line.points}
                tone={isMe ? "mine" : "neutral"}
              />
            ))}
          </span>
        )}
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

/** Freunde, die zugeschaut haben: "Luca und Nina waren dabei." */
function spectators(info: MatchInfo): string {
  const names = [
    ...(info.iCheckedIn ? ["Du"] : []),
    ...info.friendsCheckedIn.map(firstName),
  ];
  if (names.length === 0) return "";
  if (names.length === 1)
    return `${names[0]} ${names[0] === "Du" ? "warst" : "war"} dabei.`;
  return `${join(names)} waren dabei.`;
}

const OUTCOME_LABEL = {
  win: "Sieg",
  loss: "Niederlage",
  draw: "Unentschieden",
};

/** Grosses Resultat: das, was man im Feed zuerst sieht */
function Scoreboard({
  info,
  ownTeamId,
  hideScore = false,
}: {
  info: MatchInfo;
  ownTeamId?: string;
  /** Das Resultat steht schon gross über dem Bild */
  hideScore?: boolean;
}) {
  const result = info.result;
  const ended = ownTeamId ? outcome(info, ownTeamId) : null;
  const rows = [
    { team: info.home, score: result?.home, other: result?.away },
    { team: info.away, score: result?.away, other: result?.home },
  ];
  return (
    <span className="mt-4 block">
      {ended && (
        <span
          className={[
            "t-caption inline-flex h-6 items-center rounded-sm px-2 font-semibold",
            ended === "win" ? "bg-ink text-paper" : "bg-surface text-ink",
          ].join(" ")}
        >
          {OUTCOME_LABEL[ended]}
          {result?.note ? ` ${result.note}` : ""}
        </span>
      )}
      {!hideScore &&
        rows.map(({ team, score, other }) => (
          <span key={team.id} className="mt-2 flex items-center gap-3">
            <TeamBadge
              name={team.name}
              muted={!!ownTeamId && team.id !== ownTeamId}
            />
            <span
              className={[
                "t-title min-w-0 flex-1 truncate",
                !ownTeamId || team.id === ownTeamId ? "" : "text-ink-2",
              ].join(" ")}
            >
              {team.name}
            </span>
            {!hideScore && score !== undefined && (
              <span
                className={[
                  "t-numeral tabular",
                  other !== undefined && score < other ? "text-ink-3" : "",
                ].join(" ")}
              >
                {score}
              </span>
            )}
          </span>
        ))}
      <span className="t-meta mt-2 flex items-center gap-2 text-ink-2">
        <SportIcon
          sport={info.sport}
          size={20}
          aria-hidden
          className="shrink-0"
        />
        <span className="truncate">{info.league.name}</span>
      </span>
    </span>
  );
}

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
  const watched = spectators(info);

  return (
    <li className="relative after:absolute after:inset-x-0 after:bottom-0 after:h-px after:bg-line last:after:hidden">
      <button
        type="button"
        onClick={onOpen}
        className="block w-full px-4 pt-4 text-left active:bg-surface"
      >
        <span className="flex items-center gap-3">
          <AvatarStack
            people={info.reports.map((r) => ({ user: r.user, playing: true }))}
          />
          <span className="min-w-0 flex-1">
            <span className="t-body-strong block truncate">
              {authors(info, me)}
            </span>
            <span className="t-meta block text-ink-2">
              Spielbericht vom {formatDateShort(info.start)}
            </span>
          </span>
        </span>

        {info.reports.some((r) => r.photo) ? (
          <span className="relative -mx-4 block px-4">
            <ReportPhotos info={info} me={me} />
            <ScoreOverlay info={info} />
          </span>
        ) : (
          <VenueMap venue={info.venue}>
            <ScoreOverlay info={info} />
          </VenueMap>
        )}
        <Scoreboard
          hideScore
          info={info}
          ownTeamId={teamIds.size === 1 ? [...teamIds][0] : undefined}
        />

        <span className="mt-4 block">
          <ReportStats info={info} me={me} />
        </span>
        {highlights.length > 0 && (
          <span className="mt-3 flex flex-wrap gap-2">
            {highlights.map((label) => (
              <span
                key={label}
                className="t-caption flex h-6 items-center gap-1 rounded-sm bg-surface px-2 font-semibold"
              >
                <Medal size={16} weight="fill" aria-hidden />
                {label}
              </span>
            ))}
          </span>
        )}
        <ReportNotes info={info} me={me} />
        {watched && (
          <span className="t-meta mt-3 block text-ink-2">{watched}</span>
        )}
      </button>
      <div className="px-4 pb-1 pt-1">
        <ApplauseButton info={info} onToggle={onApplause} onShare={onShare} />
      </div>
    </li>
  );
}

const WEEK_SHOWN = 4;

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
          <Chip active={active === null} onToggle={() => setTeamId(null)}>
            Alle
          </Chip>
          {circles.map((team) => (
            <Chip
              key={team.id}
              active={active === team.id}
              onToggle={() => setTeamId(team.id)}
            >
              {[team.name, team.label].filter(Boolean).join(" ")}
            </Chip>
          ))}
        </div>
      )}

      {world.friends.length === 0 ? (
        <div className="mt-6 px-4">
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

          <Heading>Aktivität</Heading>
          {feed.length === 0 && (
            <p className="t-meta mt-1 px-4 text-ink-2">
              Noch keine Check-ins und Spielberichte.
            </p>
          )}
        </>
      )}
      <ul className="mt-2">
        {feed.map((item) =>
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
      <div className="h-8" />
    </Screen>
  );
}
