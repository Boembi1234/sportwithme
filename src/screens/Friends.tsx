import { Binoculars, TShirt, UserPlus } from "@phosphor-icons/react";
import { useState } from "react";
import { account } from "../data";
import { now } from "../domain/clock";
import { badgesFor } from "../domain/badges";
import { formatDayHeading, formatTime, startOfDay } from "../domain/dates";
import { isOver } from "../domain/reports";
import type { User } from "../domain/types";
import type { MatchInfo } from "../domain/world";
import { useAppData } from "../state/AppData";
import { useUi } from "../state/Ui";
import { Avatar } from "../ui/Avatar";
import { Button } from "../ui/Button";
import { MatchRow } from "../ui/MatchRow";
import { Sheet } from "../ui/Sheet";
import { Stat } from "../ui/Stat";
import { BadgeGrid } from "../ui/BadgeGrid";
import { Stamp } from "../ui/Stamp";
import { CountryMaps } from "../ui/CountryMaps";
import { countryProgress } from "../domain/regions";
import { TeamBadge } from "../ui/TeamBadge";
import { VenueMap } from "../ui/VenueMap";
import { PlanCard } from "./Plan";
import { friendUrl } from "./Account";

const SHOWN = 5;

/** Profil eines Freundes: Punkte, Sammlung, Teams, nächste Spiele, letzte Besuche */
export function FriendSheet() {
  const { world } = useAppData();
  const { friendId, closeFriend, openMatch } = useUi();
  const current = friendId
    ? (world.friends.find((u) => u.id === friendId) ?? null)
    : null;
  // Inhalt bleibt während der Ausblendung stehen
  const [last, setLast] = useState<User | null>(current);
  if (current && current.id !== last?.id) setLast(current);
  const user = current ?? last;
  if (!user) return null;

  const standing = world.standings.get(user.id);
  const rank = world.ranking.findIndex((s) => s.user.id === user.id) + 1;
  const mine = world.standings.get(world.me.id)!;
  const teams = world.teams.filter((t) => user.teamIds.includes(t.id));
  const league = new Map(world.leagues.map((l) => [l.id, l.name]));
  const at = now();
  const next = world.matches
    .filter(
      (info) =>
        !isOver(info, at) &&
        (info.friendsPlaying.some((u) => u.id === user.id) ||
          info.friendsGoing.some((u) => u.id === user.id)),
    )
    .sort((a, b) => a.start.getTime() - b.start.getTime())
    .slice(0, SHOWN);
  const visits = [...(standing?.checkIns ?? [])]
    .sort((a, b) => b.checkIn.at.localeCompare(a.checkIn.at))
    .slice(0, SHOWN)
    .flatMap(({ checkIn, score }) => {
      const info = world.matchById.get(checkIn.matchId);
      return info ? [{ info, score, at: new Date(checkIn.at) }] : [];
    });
  const diff = (standing?.points ?? 0) - mine.points;
  const first = user.name.split(" ")[0];
  const badges = badgesFor(world, user.id);
  const earned = badges.filter((b) => b.earned).length;
  const plans = world.plans.filter(
    (p) =>
      p.organizer.id === user.id ||
      p.members.some((m) => m.user.id === user.id && m.status === "going"),
  );
  const [hero, ...rest] = next;
  const plays = (info: MatchInfo) =>
    info.friendsPlaying.some((u) => u.id === user.id);
  const close = (id: string) => {
    closeFriend();
    openMatch(id);
  };
  const most = Math.max(standing?.points ?? 0, mine.points, 1);

  return (
    <Sheet
      open={current !== null}
      onClose={closeFriend}
      label={`Profil von ${user.name}`}
    >
      <div className="pb-8">
        <div className="flex items-center gap-4 px-4">
          <Avatar user={user} size={64} />
          <div className="min-w-0 flex-1">
            <h2 className="t-display truncate">{user.name}</h2>
            <span className="mt-1 flex flex-wrap gap-2">
              {teams.length === 0 && (
                <span className="t-meta text-ink-2">
                  Fan, spielt in keinem Team
                </span>
              )}
              {teams.map((team) => (
                <span key={team.id} className="flex items-center gap-2">
                  <TeamBadge name={team.name} />
                  <span className="t-meta leading-tight text-ink-2">
                    {league.get(team.leagueId)}
                  </span>
                </span>
              ))}
            </span>
          </div>
        </div>

        {/* Punkte im Vergleich: zwei Balken statt Satz */}
        <div
          className="mt-6 space-y-2 px-4"
          aria-label={`${rank}. in deiner Crew, ${standing?.points ?? 0} Punkte, du hast ${mine.points}`}
        >
          {[
            { who: first, pts: standing?.points ?? 0, bar: "bg-ink" },
            { who: "Du", pts: mine.points, bar: "bg-accent" },
          ].map((row) => (
            <div key={row.who} aria-hidden className="flex items-center gap-3">
              <span className="t-meta-strong w-12 shrink-0 truncate">
                {row.who}
              </span>
              <span className="h-3 flex-1 overflow-hidden rounded-full bg-surface">
                <span
                  className={["block h-full rounded-full", row.bar].join(" ")}
                  style={{ width: `${(row.pts / most) * 100}%` }}
                />
              </span>
              <span className="t-body-strong tabular w-12 text-right">
                {row.pts}
              </span>
            </div>
          ))}
          <p className="t-caption text-ink-2" aria-hidden>
            Rang {rank} in der Crew
            {diff !== 0 &&
              `, ${Math.abs(diff)} Punkte ${diff > 0 ? "vor" : "hinter"} dir`}
          </p>
        </div>

        <dl className="mt-6 flex gap-4 px-4">
          <Stat label="Spiele" value={standing?.checkIns.length ?? 0} />
          <Stat label="Hallen" value={standing?.collection.venues.size ?? 0} />
          <Stat
            label="Länder"
            value={
              countryProgress(standing?.collection.cantons ?? new Set()).visited
            }
          />
          <Stat label="Abzeichen" value={earned} />
        </dl>

        <h3 className="t-title mt-8 px-4">Als Nächstes</h3>
        {!hero ? (
          <p className="t-meta mt-1 px-4 text-ink-2">
            {first} hat nichts vorgemerkt und kein Spiel im Kalender.
          </p>
        ) : (
          <>
            <button
              type="button"
              onClick={() => close(hero.match.id)}
              className="mt-2 block w-full text-left"
            >
              <VenueMap venue={hero.venue} flush>
                <span
                  className={[
                    "t-caption absolute right-3 top-3 flex h-7 items-center gap-1 rounded-full px-3 font-semibold text-paper",
                    plays(hero) ? "bg-ink" : "bg-fan",
                  ].join(" ")}
                >
                  {plays(hero) ? (
                    <TShirt size={14} weight="fill" aria-hidden />
                  ) : (
                    <Binoculars size={14} weight="fill" aria-hidden />
                  )}
                  {plays(hero) ? "spielt" : "schaut zu"}
                </span>
                <span
                  className={[
                    "pointer-events-none absolute inset-x-0 bottom-0 block bg-gradient-to-t from-45% via-75% to-transparent px-4 pb-3 pt-10 text-paper",
                    plays(hero)
                      ? "from-ink/85 via-ink/50"
                      : "from-fan via-fan/80",
                  ].join(" ")}
                >
                  <span className="t-meta-strong block">
                    {formatDayHeading(hero.start, startOfDay(at))},{" "}
                    {formatTime(hero.start)}
                  </span>
                  <span className="t-title block truncate">
                    {hero.home.name}
                  </span>
                  <span className="t-title block truncate">
                    {hero.away.name}
                  </span>
                </span>
              </VenueMap>
            </button>
            {rest.map((info) => (
              <MatchRow
                key={info.match.id}
                info={info}
                showDate
                onSelect={() => close(info.match.id)}
              />
            ))}
          </>
        )}

        {plans.length > 0 && (
          <>
            <h3 className="t-title mt-8 px-4">Abgemacht</h3>
            {plans.map((plan) => (
              <PlanCard
                key={`${plan.organizer.id}-${plan.info.match.id}`}
                plan={plan}
              />
            ))}
          </>
        )}

        <h3 className="t-title mt-8 px-4">Länder</h3>
        <div className="mt-3">
          <CountryMaps keys={standing?.collection.cantons ?? new Set()} />
        </div>

        <h3 className="t-title mt-8 px-4">
          Abzeichen{" "}
          <span className="t-meta text-ink-2">
            {earned} von {badges.length}
          </span>
        </h3>
        <div className="mt-3">
          <BadgeGrid badges={badges} />
        </div>

        <h3 className="t-title mt-8 px-4">Stempel</h3>
        {visits.length === 0 ? (
          <p className="t-meta mt-1 px-4 text-ink-2">
            {first} hat noch an keinem Spiel eingecheckt.
          </p>
        ) : (
          <ul className="no-scrollbar mt-2 flex gap-3 overflow-x-auto px-4 pb-1">
            {visits.map(({ info, score, at }) => (
              <li key={info.match.id} className="w-24 shrink-0">
                <button
                  type="button"
                  onClick={() => close(info.match.id)}
                  className="flex w-full flex-col items-center text-center"
                >
                  <Stamp
                    venue={info.venue.name}
                    city={info.venue.city}
                    date={at}
                    size={88}
                    tone="neutral"
                  />
                  <span className="t-caption mt-1 block w-full truncate">
                    {info.venue.city}
                  </span>
                  {score.total > 0 && (
                    <span className="t-caption tabular font-semibold">
                      +{score.total}
                    </span>
                  )}
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </Sheet>
  );
}

/** Alle Freunde und der Link, über den weitere dazukommen */
export function FriendsSheet() {
  const { world } = useAppData();
  const { friendsOpen, closeFriends, openFriend, openAccount } = useUi();
  const [note, setNote] = useState("");
  const friends = [...world.friends].sort((a, b) =>
    a.name.localeCompare(b.name, "de"),
  );

  async function share() {
    const url = friendUrl(account!.id);
    const text =
      "Komm in meine Crew auf Sportwithme, dann sehen wir, wo wir spielen und zuschauen:";
    try {
      if (navigator.share) return void (await navigator.share({ text, url }));
    } catch {
      return;
    }
    const copied = await navigator.clipboard?.writeText(`${text} ${url}`).then(
      () => true,
      () => false,
    );
    setNote(copied ? "Link kopiert." : url);
  }

  return (
    <Sheet open={friendsOpen} onClose={closeFriends} label="Deine Crew">
      <div className="px-4 pb-8">
        <h2 className="t-display">Deine Crew</h2>
        <p className="t-meta mt-1 text-ink-2">
          {account
            ? "Schick deinen Link. Wer ihn öffnet, kann dich hinzufügen, und ihr seht gegenseitig, wo ihr spielt und zuschaut."
            : "Das sind Beispielfreunde der Demo. Mit einem Konto lädst du deine eigenen Freunde ein."}
        </p>
        {account ? (
          <Button
            variant="primary"
            className="mt-4"
            icon={<UserPlus size={20} aria-hidden />}
            onClick={share}
          >
            Freunde einladen
          </Button>
        ) : (
          <Button
            variant="primary"
            className="mt-4"
            onClick={() => {
              closeFriends();
              openAccount();
            }}
          >
            Anmelden oder Konto erstellen
          </Button>
        )}
        {note && (
          <p role="status" className="t-meta mt-2 break-all text-ink-2">
            {note}
          </p>
        )}
        <ul className="mt-6">
          {friends.map((user) => (
            <li key={user.id}>
              <button
                type="button"
                className="flex min-h-14 w-full items-center gap-3 border-b border-line py-2 text-left active:bg-surface"
                onClick={() => {
                  closeFriends();
                  openFriend(user.id);
                }}
              >
                <Avatar user={user} />
                <span className="t-body-strong min-w-0 flex-1 truncate">
                  {user.name}
                </span>
                <span className="t-meta tabular text-ink-2">
                  {world.standings.get(user.id)?.points ?? 0} Punkte
                </span>
              </button>
            </li>
          ))}
        </ul>
        {friends.length === 0 && (
          <p className="t-meta mt-4 text-ink-2">Noch niemand in deiner Crew.</p>
        )}
      </div>
    </Sheet>
  );
}
