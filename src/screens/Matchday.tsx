import { t } from "../i18n";
import { useState } from "react";
import { Check, Medal } from "@phosphor-icons/react";
import { now } from "../domain/clock";
import {
  lineup,
  myTeamIn,
  nominees,
  phaseOf,
  potmState,
  type Phase,
} from "../domain/matchday";
import type { Team, User } from "../domain/types";
import type { MatchInfo, MatchMeetup } from "../domain/world";
import { useAppData } from "../state/AppData";
import { useUi } from "../state/Ui";
import { Avatar } from "../ui/Avatar";
import { TeamBadge } from "../ui/TeamBadge";

function firstName(user: User): string {
  return user.name.split(" ")[0];
}

/** «Lucas» → «Lucas'», «Mia» → «Mias» */
export function possessive(name: string): string {
  return /[sxzß]$/i.test(name) ? `${name}'` : `${name}s`;
}

export function PhaseLine({ phase }: { phase: Phase }) {
  if (phase !== "live") return null;
  return (
    <p className="t-meta-strong mt-2 flex items-center gap-2 text-accent">
      <span aria-hidden className="size-2 rounded-full bg-accent" />
      {t("match.live")}
    </p>
  );
}

/** Teamname, der die Teamseite öffnet */
export function TeamLink({ team }: { team: Team }) {
  const { openTeam } = useUi();
  if (team.opponent)
    return <span className="text-balance">{team.name}</span>;
  return (
    <button
      type="button"
      onClick={() => openTeam(team.id)}
      className="text-balance text-left underline-offset-4 active:underline"
    >
      {team.name}
    </button>
  );
}

function TeamLineup({ info, team }: { info: MatchInfo; team: Team }) {
  const { world } = useAppData();
  const rows = lineup(world, info, team);
  if (rows.length === 0) return null;
  const confirmed = rows.filter((r) => r.confirmed).length;
  const over = phaseOf(info, now()) === "after";
  return (
    <section className="mt-4">
      <div className="flex items-center gap-3">
        <TeamBadge
          name={team.name}
          crestUrl={team.crestUrl}
          color={team.color}
        />
        <p className="min-w-0 flex-1">
          <span className="t-body-strong block truncate">{team.name}</span>
          <span className="t-meta block text-ink-2">
            {confirmed === 0
              ? `${rows.length} im Kader`
              : `${confirmed} von ${rows.length} ${over ? "spielten" : "spielen"}`}
          </span>
        </p>
      </div>
      <ul className="mt-2 flex flex-wrap gap-2">
        {rows.map((row) => (
          <li
            key={row.spot?.id ?? row.userId}
            className={[
              "t-meta flex min-h-8 items-center gap-1 rounded-full px-3",
              row.confirmed ? "bg-ink text-paper" : "bg-surface text-ink-2",
            ].join(" ")}
          >
            {row.spot?.number !== undefined && (
              <span className="tabular">{row.spot.number}</span>
            )}
            {row.name}
          </li>
        ))}
      </ul>
    </section>
  );
}

/** Wer spielt, nach Team */
export function Lineups({ info }: { info: MatchInfo }) {
  const { world } = useAppData();
  const teams = [info.home, info.away].filter((t) =>
    world.roster.some((s) => s.teamId === t.id) ||
    info.playing.some((u) => u.teamIds.includes(t.id)),
  );
  if (teams.length === 0) return null;
  return (
    <>
      <h3 className="t-title mt-8">{t("match.lineup")}</h3>
      {teams.map((team) => (
        <TeamLineup key={team.id} info={info} team={team} />
      ))}
    </>
  );
}

function meetupLine(m: MatchMeetup): string {
  const n = m.going.length;
  const who =
    n === 0
      ? "noch niemand dabei"
      : n === 1
        ? `mit ${firstName(m.going[0])}`
        : `mit ${firstName(m.going[0])} und ${n - 1} weiteren`;
  return m.note ? `${m.note}, ${who}` : who;
}

/** Treffpunkte zu diesem Spiel */
export function Meetups({ info }: { info: MatchInfo }) {
  const { joinMeetup } = useAppData();
  const [busy, setBusy] = useState<string | null>(null);
  if (info.meetups.length === 0) return null;
  return (
    <>
      <h3 className="t-title mt-8">{t("match.meetups")}</h3>
      <ul className="mt-1">
        {info.meetups.map((m) => (
          <li
            key={m.organizer.id}
            className="flex min-h-14 items-center gap-3 py-2"
          >
            <Avatar user={m.organizer} />
            <span className="min-w-0 flex-1">
              <span className="t-body-strong block truncate">
                {m.mine === "organizer"
                  ? "Dein Treffpunkt"
                  : `${possessive(firstName(m.organizer))} Treffpunkt`}
              </span>
              <span className="t-meta block text-ink-2">{meetupLine(m)}</span>
            </span>
            {m.mine === "going" || m.mine === "organizer" ? (
              <Check
                size={20}
                weight="bold"
                className="text-ink-2"
                aria-label="Du bist dabei"
              />
            ) : (
              <button
                type="button"
                disabled={busy !== null}
                onClick={async () => {
                  setBusy(m.organizer.id);
                  await joinMeetup(info.match.id, m.organizer.id);
                  setBusy(null);
                }}
                className="t-meta-strong min-h-11 rounded-full px-4 inset-ring-2 inset-ring-ink active:bg-surface"
              >
                {busy === m.organizer.id ? "…" : t("match.join")}
              </button>
            )}
          </li>
        ))}
      </ul>
    </>
  );
}

/** Der Treffpunkt eines Freundes, dem ich noch nicht beigetreten bin */
export function joinableMeetup(info: MatchInfo): MatchMeetup | null {
  if (info.meetups.some((m) => m.mine === "organizer" || m.mine === "going"))
    return null;
  return (
    info.meetups.find((m) => m.mine === null || m.mine === "open") ?? null
  );
}

/** Fotos aus Spielberichten und Check-ins */
export function Gallery({ info }: { info: MatchInfo }) {
  const { world } = useAppData();
  const photos = [
    ...info.reports
      .filter((r) => r.photo)
      .map((r) => ({ id: `r-${r.user.id}`, src: r.photo!, user: r.user })),
    ...world.feed
      .filter(
        (item) =>
          item.kind === "checkIn" &&
          item.info.match.id === info.match.id &&
          item.photo,
      )
      .map((item) => {
        const c = item as Extract<typeof item, { kind: "checkIn" }>;
        return { id: `c-${c.user.id}`, src: c.photo!, user: c.user };
      }),
  ];
  if (photos.length === 0) return null;
  return (
    <>
      <h3 className="t-title mt-8">{t("match.photos")}</h3>
      <div className="no-scrollbar -mx-4 mt-3 flex snap-x snap-mandatory gap-1 overflow-x-auto px-4">
        {photos.map((p) => (
          <img
            key={p.id}
            src={p.src}
            alt={`Foto von ${p.user.id === world.me.id ? "dir" : firstName(p.user)}`}
            loading="lazy"
            className={[
              "aspect-[4/3] shrink-0 snap-center bg-surface object-cover",
              photos.length === 1 ? "w-full" : "w-[80%]",
            ].join(" ")}
          />
        ))}
      </div>
    </>
  );
}

/** Spieler des Spiels: abstimmen oder Gewinner zeigen */
export function Potm({ info }: { info: MatchInfo }) {
  const { world, votePotm } = useAppData();
  const [busy, setBusy] = useState(false);
  const state = potmState(world, info, now());
  const team = myTeamIn(world, info);
  const nameOf = (id: string) =>
    id === world.me.id
      ? "Du"
      : (world.roster.find((s) => s.userId === id)?.name ??
        [...world.friends, world.me].find((u) => u.id === id)?.name ??
        "Jemand aus dem Team");

  if (state.winner) {
    return (
      <div className="mt-8 flex items-center gap-3 border-y border-line py-3">
        <Medal size={28} weight="fill" className="text-accent" aria-hidden />
        <p>
          <span className="t-meta block text-ink-2">Spieler des Spiels</span>
          <span className="t-body-strong block">{nameOf(state.winner)}</span>
        </p>
      </div>
    );
  }
  if (!state.canVote || !team) return null;
  const list = nominees(world, info, team);
  if (list.length === 0) return null;

  async function vote(id: string) {
    setBusy(true);
    await votePotm(info.match.id, state.myVote === id ? null : id);
    setBusy(false);
  }

  return (
    <section className="mt-8">
      <h3 className="t-title flex items-center gap-2">
        <Medal size={24} className="text-accent" aria-hidden />
        Spieler des Spiels
      </h3>
      <p className="t-meta mt-1 text-ink-2">
        {state.myVote
          ? `Deine Stimme ist bei ${nameOf(state.myVote)}. ${state.votes === 1 ? "1 Stimme" : `${state.votes} Stimmen`} bisher.`
          : "Wer war heute am besten? Eine Stimme, 24 Stunden lang."}
      </p>
      <ul className="mt-2 flex flex-wrap gap-2">
        {list.map((n) => {
          const on = state.myVote === n.userId;
          return (
            <li key={n.userId}>
              <button
                type="button"
                aria-pressed={on}
                disabled={busy}
                onClick={() => vote(n.userId)}
                className={[
                  "t-meta-strong min-h-11 rounded-full px-4",
                  on
                    ? "bg-accent text-paper"
                    : "inset-ring-2 inset-ring-line active:bg-surface",
                ].join(" ")}
              >
                {n.name}
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
