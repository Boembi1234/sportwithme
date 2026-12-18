import { t } from "../i18n";
import { useState } from "react";
import { Check } from "@phosphor-icons/react";
import type { Phase } from "../domain/matchday";
import type { Team, User } from "../domain/types";
import type { MatchInfo, MatchMeetup } from "../domain/world";
import { useAppData } from "../state/AppData";
import { useUi } from "../state/Ui";
import { Avatar } from "../ui/Avatar";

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
export function Meetups({ info, hideMine = false }: { info: MatchInfo; hideMine?: boolean }) {
  const { joinMeetup } = useAppData();
  const [busy, setBusy] = useState<string | null>(null);
  // Meinen eigenen zeigt das Spiel schon mit allen Antworten
  const list = info.meetups.filter((m) => !((info.ownMatch || hideMine) && m.mine === "organizer"));
  if (list.length === 0) return null;
  return (
    <>
      <h3 className="t-title mt-8">{t("match.meetups")}</h3>
      <ul className="mt-1">
        {list.map((m) => (
          <li
            key={m.organizer.id}
            className="flex min-h-14 items-center gap-3 py-2"
          >
            <Avatar user={m.organizer} />
            <span className="min-w-0 flex-1">
              <span className="t-body-strong block truncate">
                {m.mine === "organizer"
                  ? "Dein Treffpunkt"
                  : info.friendsPlaying.some((u) => u.id === m.organizer.id)
                    ? `${firstName(m.organizer)} spielt und lädt ein`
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
