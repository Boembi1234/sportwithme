import {
  Binoculars,
  Check,
  TShirt,
  UsersThree,
} from "@phosphor-icons/react";
import { formatTime } from "../domain/dates";
import type { User } from "../domain/types";
import type { MatchInfo, World } from "../domain/world";
import { SportIcon } from "./SportIcon";
import { SPORT_LABEL } from "../domain/types";

/** «Unihockey, Herren L-UPL»: Sportart vorne, ausser die Liga nennt sie schon */
export function leagueLabel(info: MatchInfo): string {
  const sport = SPORT_LABEL[info.sport];
  return info.league.name.toLowerCase().includes(sport.toLowerCase())
    ? info.league.name
    : `${sport}, ${info.league.name}`;
}
import { VenueMap } from "./VenueMap";

/** Pink, wenn Freunde zuschauen; schwarz, wenn ein Freund spielt; sonst grau */
function tone(info: MatchInfo) {
  if (info.friendsPlaying.length > 0)
    return { veil: "from-ink/85 via-ink/55", mark: "bg-ink" };
  if (info.friendsGoing.length + info.friendsCheckedIn.length > 0 || info.iGo)
    return { veil: "from-fan via-fan/80", mark: "bg-fan" };
  return { veil: "from-draw via-draw/70", mark: "bg-draw" };
}

/** Avatar mit kleiner Rollen-Marke: Trikot spielt, Fernglas schaut zu */
function Face({ user, plays }: { user: User; plays: boolean }) {
  const Role = plays ? TShirt : Binoculars;
  return (
    <span className="relative ml-1 first:ml-0">
      <span className="t-caption grid size-8 place-items-center rounded-full bg-surface font-semibold ring-2 ring-paper">
        {user.initials}
      </span>
      <span
        className={[
          "absolute -bottom-0.5 -right-0.5 grid size-4 place-items-center rounded-full text-paper ring-2 ring-paper",
          plays ? "bg-ink" : "bg-fan",
        ].join(" ")}
      >
        <Role size={9} weight="fill" />
      </span>
    </span>
  );
}

interface MatchCardProps {
  /** Nicht mehr gebraucht, bleibt für bestehende Aufrufer */
  world?: World;
  info: MatchInfo;
  onOpen(): void;
  /** Zusatz rechts unten, z. B. die Distanz */
  aside?: string;
  /** Grosse Variante für den Aufmacher */
  hero?: boolean;
  onGo?(): void;
  /** Mit Freunden abmachen */
  onPlan?(): void;
}

/** Ein Spiel als Bild: Halle auf der Karte, Teams im Schleier, wer dort ist */
export function MatchCard({
  info,
  onOpen,
  aside,
  hero = false,
  onGo,
  onPlan,
}: MatchCardProps) {
  const t = tone(info);
  const people = [
    ...info.friendsPlaying.map((user) => ({ user, plays: true })),
    ...[...info.friendsGoing, ...info.friendsCheckedIn].map((user) => ({
      user,
      plays: false,
    })),
  ].filter((p, i, all) => all.findIndex((q) => q.user.id === p.user.id) === i);
  const going = people.filter((p) => !p.plays).length + (info.iGo ? 1 : 0);
  const label = [
    `${info.home.name} gegen ${info.away.name}`,
    formatTime(info.start),
    people.length ? `${people.length} aus deiner Crew` : "",
  ]
    .filter(Boolean)
    .join(", ");

  return (
    <article className="border-b-8 border-surface">
      <button
        type="button"
        onClick={onOpen}
        aria-label={label}
        className="block w-full text-left active:opacity-90"
      >
        <VenueMap venue={info.venue} flush>
          <span
            className={[
              "pointer-events-none absolute inset-x-0 bottom-0 block bg-gradient-to-t from-45% via-75% to-transparent px-4 pb-3 pt-10 text-paper",
              t.veil,
            ].join(" ")}
          >
            <span className="t-meta-strong block tabular">
              {formatTime(info.start)}
              {hero &&
                `, ${info.start.toLocaleDateString("de-CH", { weekday: "long", day: "numeric", month: "long" })}`}
            </span>
            <span
              className={[
                hero ? "t-display" : "t-title",
                "block truncate leading-tight",
              ].join(" ")}
            >
              {info.home.name}
            </span>
            <span
              className={[
                hero ? "t-display" : "t-title",
                "block truncate leading-tight",
              ].join(" ")}
            >
              {info.away.name}
            </span>
          </span>
        </VenueMap>
        <span className="block px-4 py-3">
          <span className="flex items-center gap-2">
            <SportIcon
              sport={info.sport}
              size={20}
              aria-hidden
              className="shrink-0 text-ink-2"
            />
            <span className="t-meta min-w-0 truncate text-ink-2">
              {leagueLabel(info)}
            </span>
          </span>
          {(people.length > 0 || aside) && (
            <span className="mt-2 flex items-center">
              {people.slice(0, 5).map((p) => (
                <Face key={p.user.id} user={p.user} plays={p.plays} />
              ))}
              {aside && (
                <span className="t-caption tabular ml-auto text-ink-2">{aside}</span>
              )}
            </span>
          )}
        </span>
      </button>
      {onGo && (
        <div className="flex gap-2 px-4 pb-4">
          <button
            type="button"
            onClick={onGo}
            aria-pressed={info.iGo}
            className={[
              "t-body-strong flex h-12 flex-1 items-center justify-center gap-2 rounded-md",
              info.iGo
                ? "bg-ink text-paper"
                : "bg-surface text-ink active:bg-line",
            ].join(" ")}
          >
            {info.iGo && <Check size={20} weight="bold" aria-hidden />}
            {info.iGo
              ? "Du gehst hin"
              : going > 0
                ? `Hin, mit ${going} aus der Crew`
                : "Ich gehe hin"}
          </button>
          {onPlan && (
            <button
              type="button"
              onClick={onPlan}
              className="t-body-strong flex h-12 flex-1 items-center justify-center gap-2 rounded-md bg-accent text-paper active:bg-accent-pressed"
            >
              <UsersThree size={20} aria-hidden />
              Abmachen
            </button>
          )}
        </div>
      )}
    </article>
  );
}
