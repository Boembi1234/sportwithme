import { FeedPosts } from "./CrewScreen";
import { confirmAction, showToast } from "../ui/Feedback";
import { t } from "../i18n";
import { DotsThree, Flag, Prohibit, QrCode, UserMinus, UserPlus } from "@phosphor-icons/react";
import { useEffect, useState } from "react";
import { account, dataSource } from "../data";
import { now } from "../domain/clock";
import { isOver } from "../domain/reports";
import type { Person, User } from "../domain/types";
import { useAppData } from "../state/AppData";
import { useUi } from "../state/Ui";
import { AskFriend } from "../ui/AskFriend";
import { Avatar } from "../ui/Avatar";
import { Button } from "../ui/Button";
import { MatchRow } from "../ui/MatchRow";
import { PersonRow, Suggestions } from "../ui/People";
import { PersonCard, useFollow } from "../ui/PersonCard";
import { ProfileTeamResults } from "../ui/TeamResults";
import { Sheet } from "../ui/Sheet";

import { PlayerProfile } from "../ui/PlayerProfile";
import { shareLink } from "../ui/share";
import { leaderboard, mainLabel, ranks, type BoardKind } from "../domain/leaderboard";
import { Chip } from "../ui/Chip";
import { FriendQr } from "../ui/FriendQr";
import { myInviteUrl } from "../ui/StartSteps";

const UNIT: Record<BoardKind, [string, string]> = {
  played: ["Spiel", "Spiele"],
  main: ["", ""],
  watched: ["Fanpunkt", "Fanpunkte"],
};

/** Crew-Ranglisten: gespielt, Hauptwert, zugeschaut */
function Boards({ onOpen }: { onOpen(user: User): void }) {
  const { world } = useAppData();
  const [kind, setKind] = useState<BoardKind>("played");
  const main = mainLabel(world);
  const rows = leaderboard(world, kind, now());
  const rank = ranks(rows);
  const tabs: [BoardKind, string][] = [
    ["played", t("crew.board.played")],
    ["main", main],
    ["watched", t("crew.board.watched")],
  ];
  return (
    <section className="mt-8">
      <h3 className="t-title">{t("crew.board")}</h3>
      <div className="mt-3 flex gap-2" role="tablist">
        {tabs.map(([id, label]) => (
          <Chip key={id} active={kind === id} onToggle={() => setKind(id)}>
            {label}
          </Chip>
        ))}
      </div>
      <ol className="mt-3">
        {rows.map((row, i) => {
          const [one, many] =
            kind === "main" ? [main, main] : UNIT[kind];
          return (
            <li key={row.user.id}>
              <button
                type="button"
                disabled={row.user.isMe}
                onClick={() => onOpen(row.user)}
                className={[
                  "flex min-h-14 w-full items-center gap-3 border-b border-line py-2 text-left",
                  row.user.isMe ? "-mx-4 w-[calc(100%+2rem)] bg-accent-tint px-4" : "active:bg-surface",
                ].join(" ")}
              >
                <span className="t-body-strong tabular w-7 text-ink-2">
                  {rank[i]}.
                </span>
                <Avatar user={row.user} />
                <span className="t-body-strong min-w-0 flex-1 truncate">
                  {row.user.isMe ? "Du" : row.user.name}
                </span>
                <span className="t-meta tabular text-ink-2">
                  {row.value} {row.value === 1 ? one : many}
                </span>
              </button>
            </li>
          );
        })}
      </ol>
    </section>
  );
}

/** Offene Anfragen an mich */
function Requests({ onOpen }: { onOpen(user: User): void }) {
  const { world, answerFriend } = useAppData();
  const incoming = world.friendRequests.incoming;
  if (incoming.length === 0) return null;
  return (
    <section className="mt-6">
      <h3 className="t-title">{t("crew.requests")}</h3>
      <ul className="mt-1">
        {incoming.map((user) => (
          <li
            key={user.id}
            className="flex min-h-14 items-center gap-3 border-b border-line py-2"
          >
            <button type="button" onClick={() => onOpen(user)} className="flex min-h-11 min-w-0 flex-1 items-center gap-3 text-left active:opacity-70">
              <Avatar user={user} link={false} />
              <span className="t-body-strong min-w-0 truncate">{user.name}</span>
            </button>
            <button
              type="button"
              onClick={() => answerFriend(user.id, false)}
              className="t-meta-strong min-h-11 px-3 text-ink-2"
            >
              Ablehnen
            </button>
            <button
              type="button"
              onClick={() => answerFriend(user.id, true)}
              className="t-meta-strong min-h-11 rounded-full bg-ink px-4 text-paper"
            >
              Annehmen
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}

const SHOWN = 2;
const POSTS = 5;

/** Lädt die Karte einer Person, die nicht zu meinen Freunden, Teams oder Follows gehört */
function useStranger(id: string | null): { person: Person | null; missing: boolean } {
  const [found, setFound] = useState<{ id: string; person: Person | null } | null>(null);
  useEffect(() => {
    if (!id) return;
    let current = true;
    dataSource.getPerson(id).then(
      (person) => current && setFound({ id, person }),
      () => current && setFound({ id, person: null }),
    );
    return () => {
      current = false;
    };
  }, [id]);
  const mine = found && found.id === id ? found : null;
  return { person: mine?.person ?? null, missing: Boolean(mine && !mine.person) };
}

/** Profil eines Freundes: gleich aufgebaut wie das eigene, dazu «Gemeinsam». Bei Unbekannten nur die Karte */
export function FriendSheet() {
  const { world, block, reportContent, removeFriend } = useAppData();
  const { friendId, closeFriend, openMatch } = useUi();
  const known = friendId ? (world.friends.find((u) => u.id === friendId) ?? null) : null;
  const { person, missing } = useStranger(friendId && !known && friendId !== world.me.id ? friendId : null);
  const { busy, set: setFollow } = useFollow();
  const current = known ?? person?.user ?? null;
  // Inhalt bleibt während der Ausblendung stehen
  const [last, setLast] = useState<User | null>(current);
  const [menu, setMenu] = useState(false);
  const [notice, setNotice] = useState("");
  const [postsShown, setPostsShown] = useState(POSTS);
  const [card, setCard] = useState<Person | null>(null);
  if (current && (current.id !== last?.id || card !== person)) {
    setLast(current);
    setCard(person);
    if (current.id !== last?.id) setPostsShown(POSTS);
  }
  useEffect(() => {
    if (!missing) return;
    closeFriend();
    showToast("Dieses Profil lässt sich gerade nicht öffnen.");
  }, [missing, closeFriend]);
  const user = current ?? last;
  if (!user) return null;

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
  const first = user.name.split(" ")[0];
  // Beiträge der Person: eigene Spielberichte, Einträge und Check-ins
  const posts = world.feed.filter((item) =>
    item.kind === "report"
      ? item.info.reports.some((r) => r.user.id === user.id)
      : item.user.id === user.id,
  );
  const close = (id: string) => {
    closeFriend();
    openMatch(id);
  };

  return (
    <Sheet
      open={current !== null}
      onClose={() => {
        setMenu(false);
        setNotice("");
        closeFriend();
      }}
      label={`Profil von ${user.name}`}
      action={
        <button
          type="button"
          aria-label="Weitere Aktionen"
          aria-expanded={menu}
          onClick={() => setMenu(!menu)}
          className="grid size-11 place-items-center rounded-full active:bg-surface"
        >
          <DotsThree size={24} weight="bold" aria-hidden />
        </button>
      }
    >
      <div className="pb-8">
        {menu && (
          <div className="mx-4 mb-4 rounded-md bg-surface p-2">
            <button
              type="button"
              onClick={async () => {
                await reportContent("profile", user.id);
                setMenu(false);
                setNotice(`Danke. Wir schauen uns das Profil von ${first} an.`);
              }}
              className="t-body flex h-11 w-full items-center gap-3 rounded-sm px-2 text-left active:bg-line"
            >
              <Flag size={20} aria-hidden /> Melden
            </button>
            <button
              type="button"
              onClick={async () => {
                if (!(await confirmAction({ title: `${first} blockieren?`, text: user.viaTeam || user.followed || card ? "Ihr seht einander danach nicht mehr." : "Ihr seht einander danach nicht mehr, und die Freundschaft endet.", action: "Blockieren" }))) return;
                await block(user.id, true);
                setMenu(false);
                closeFriend();
              }}
              className="t-body flex h-11 w-full items-center gap-3 rounded-sm px-2 text-left active:bg-line"
            >
              <Prohibit size={20} aria-hidden /> Blockieren
            </button>
            {!user.viaTeam && !user.followed && !card && (
              <button
                type="button"
                onClick={async () => {
                  if (!(await confirmAction({ title: `${first} als Freund entfernen?`, text: "Ihr seht danach nicht mehr, wann der andere spielt. Du kannst jederzeit wieder eine Anfrage schicken.", action: "Entfernen" }))) return;
                  await removeFriend(user.id);
                  setMenu(false);
                  closeFriend();
                  showToast(`${first} entfernt.`);
                }}
                className="t-body flex h-11 w-full items-center gap-3 rounded-sm px-2 text-left active:bg-line"
              >
                <UserMinus size={20} aria-hidden /> Als Freund entfernen
              </button>
            )}
          </div>
        )}
        {notice && (
          <p role="status" className="t-meta mx-4 mb-4 rounded-md bg-surface p-3">
            {notice}
          </p>
        )}
        {user.followed && (
          <div className="mx-4 mb-4 flex flex-col gap-3 rounded-md bg-surface p-4">
            <p className="t-meta">
              Du folgst {first} und siehst Spiele und Resultate. Fotos, Notizen und Check-ins seht ihr als Freunde.
            </p>
            <AskFriend user={user} wide />
            <button type="button" disabled={busy} onClick={() => setFollow(user.id, false, `Du folgst ${first} nicht mehr.`)} className="t-meta-strong h-11">
              Nicht mehr folgen
            </button>
          </div>
        )}
        {user.viaTeam && (
          <div className="mx-4 mb-4 flex flex-col gap-3 rounded-md bg-surface p-4">
            <p className="t-meta">
              Ihr spielt im selben Team und seht voneinander Spiele und Resultate. Fotos, Notizen und Check-ins seht ihr als Freunde.
            </p>
            <AskFriend user={user} wide />
          </div>
        )}
        {card ? (
          <PersonCard person={card} />
        ) : (
        <PlayerProfile
          key={user.id}
          world={world}
          user={user}
          onOpenMatch={close}
          posts={
        <section className="pt-2">
          {posts.length === 0 ? (
            <p className="t-meta mt-4 px-4 text-ink-2">
              {user.viaTeam || user.followed ? `${first} hat noch keine Resultate geteilt.` : `${first} hat noch keine Resultate und Check-ins geteilt.`}
            </p>
          ) : (
            <>
              <FeedPosts items={posts.slice(0, postsShown)} onOpenMatch={close} />
              {posts.length > postsShown && (
                <button
                  type="button"
                  onClick={() => setPostsShown((n) => n + POSTS)}
                  className="t-meta-strong mx-4 mt-2 h-11 text-ink-2 underline underline-offset-4"
                >
                  Weitere Beiträge
                </button>
              )}
            </>
          )}
        </section>
          }
          after={
            <>
            <ProfileTeamResults world={world} user={user} onOpen={close} />
            <section className="mt-8">
              <h3 className="t-title px-4">Als Nächstes</h3>
              {next.length === 0 ? (
                <p className="t-meta mt-1 px-4 text-ink-2">
                  {first} hat nichts vorgemerkt und kein Spiel im Kalender.
                </p>
              ) : (
                next.map((info) => (
                  <MatchRow
                    key={info.match.id}
                    info={info}
                    showDate
                    onSelect={() => close(info.match.id)}
                  />
                ))
              )}
            </section>
            </>
          }
        />
        )}
      </div>
    </Sheet>
  );
}

/** Freunde: wer befreundet ist, mit «Entfernen»; dazu Anfragen und Rangliste */
export function FriendsSheet() {
  const { world, removeFriend, removeFollower } = useAppData();
  const { busy: unfollowing, set: setFollow } = useFollow();
  const { friendsOpen, closeFriends, openFriend, openAccount } = useUi();
  const [note, setNote] = useState("");
  const [tab, setTab] = useState<"freunde" | "rangliste">("freunde");
  const [busy, setBusy] = useState<string | null>(null);
  const sorted = [...world.friends].sort((a, b) =>
    a.name.localeCompare(b.name, "de"),
  );
  const friends = sorted.filter((u) => !u.followed);
  const followed = sorted.filter((u) => u.followed);
  const requests = world.friendRequests.incoming.length;

  const [qrUrl, setQrUrl] = useState<string | null>(null);

  async function toggleQr() {
    setQrUrl(qrUrl ? null : await myInviteUrl());
  }

  async function share() {
    const url = await myInviteUrl();
    const text =
      "Komm zu mir auf Sportwithme, dann sehen wir, wo wir spielen und zuschauen:";
    setNote(await shareLink(text, url));
  }

  async function remove(user: User) {
    const first = user.name.split(" ")[0];
    if (!(await confirmAction({ title: `${first} als Freund entfernen?`, text: "Ihr seht danach nicht mehr, wann der andere spielt. Du kannst jederzeit wieder eine Anfrage schicken.", action: "Entfernen" }))) return;
    setBusy(user.id);
    try {
      await removeFriend(user.id);
      showToast(`${first} entfernt.`);
    } catch {
      showToast("Das hat nicht geklappt. Prüfe die Verbindung und versuch es nochmals.");
    }
    setBusy(null);
  }

  async function dropFollower(user: User) {
    setBusy(user.id);
    try {
      await removeFollower(user.id);
      showToast(`${user.name.split(" ")[0]} folgt dir nicht mehr.`);
    } catch {
      showToast("Das hat nicht geklappt. Prüfe die Verbindung und versuch es nochmals.");
    }
    setBusy(null);
  }

  const open = (user: User) => {
    closeFriends();
    openFriend(user.id);
  };

  const tabButton = (id: "freunde" | "rangliste", label: string, count?: number) => (
    <button
      type="button"
      role="tab"
      aria-selected={tab === id}
      onClick={() => setTab(id)}
      className={[
        "t-body-strong flex h-12 flex-1 items-center justify-center gap-2 border-b-2",
        tab === id ? "border-ink text-ink" : "border-line text-ink-2",
      ].join(" ")}
    >
      {label}
      {count !== undefined && <span className="t-meta tabular">{count}</span>}
    </button>
  );

  return (
    <Sheet open={friendsOpen} onClose={closeFriends} label="Freunde">
      <div className="px-4 pb-8">
        <h2 className="t-display">Freunde</h2>
        {account ? (
          <>
            <div className="mt-4 flex gap-2">
              <Button variant="primary" icon={<UserPlus size={20} aria-hidden />} onClick={share}>
                Freunde einladen
              </Button>
              <Button
                variant={qrUrl ? "selected" : "secondary"}
                icon={<QrCode size={20} aria-hidden />}
                aria-expanded={Boolean(qrUrl)}
                onClick={toggleQr}
                className="w-auto! shrink-0"
              >
                QR-Code
              </Button>
            </div>
            {qrUrl && <FriendQr url={qrUrl} />}
          </>
        ) : (
          <>
            <p className="t-meta mt-1 text-ink-2">
              Das sind Beispielfreunde der Demo. Mit einem Konto lädst du deine eigenen Freunde ein.
            </p>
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
          </>
        )}
        {note && (
          <p role="status" className="t-meta mt-2 break-all text-ink-2">
            {note}
          </p>
        )}
        <Requests onOpen={open} />
        {friendsOpen && <Suggestions onOpen={open} />}
        <div role="tablist" className="mt-6 flex">
          {tabButton("freunde", "Freunde und Team", friends.length)}
          {tabButton("rangliste", "Rangliste")}
        </div>
        {tab === "rangliste" ? (
          friends.length > 0 ? (
            <Boards onOpen={open} />
          ) : (
            <p className="t-meta mt-4 text-ink-2">Die Rangliste startet, sobald du Freunde hast.</p>
          )
        ) : friends.length === 0 ? (
          <p className="t-meta mt-4 text-ink-2">
            Noch keine Freunde. Schick deinen Link{requests ? " oder nimm eine Anfrage an" : ""}.
          </p>
        ) : (
          <ul className="mt-1">
            {friends.map((user) => (
              <li key={user.id} className="flex min-h-16 items-center gap-3 border-b border-line py-2">
                <button
                  type="button"
                  onClick={() => open(user)}
                  className="flex min-w-0 flex-1 items-center gap-3 text-left active:opacity-70"
                >
                  <Avatar user={user} link={false} />
                  <span className="min-w-0">
                    <span className="t-body-strong block truncate">{user.name}</span>
                    <span className="t-meta block truncate text-ink-2">
                      {user.viaTeam ? "Aus deinem Team" : `${world.standings.get(user.id)?.points ?? 0} Punkte`}
                    </span>
                  </span>
                </button>
                {user.viaTeam ? (
                  <AskFriend user={user} />
                ) : (
                  <button
                    type="button"
                    disabled={busy === user.id}
                    onClick={() => remove(user)}
                    aria-label={`${user.name} als Freund entfernen`}
                    className="t-meta-strong min-h-11 shrink-0 rounded-full bg-surface px-4 text-ink active:bg-line"
                  >
                    {busy === user.id ? "…" : "Entfernen"}
                  </button>
                )}
              </li>
            ))}
          </ul>
        )}
        {tab === "freunde" && followed.length > 0 && (
          <section className="mt-8">
            <h3 className="t-title">Du folgst</h3>
            <ul className="mt-1">
              {followed.map((user) => (
                <PersonRow key={user.id} user={user} onOpen={() => open(user)}>
                  <button type="button" disabled={unfollowing} onClick={() => setFollow(user.id, false, `Du folgst ${user.name.split(" ")[0]} nicht mehr.`)} aria-label={`${user.name} nicht mehr folgen`} className="t-meta-strong min-h-11 shrink-0 rounded-full bg-surface px-4 text-ink active:bg-line">
                    Entfolgen
                  </button>
                </PersonRow>
              ))}
            </ul>
          </section>
        )}
        {tab === "freunde" && world.followers.length > 0 && (
          <section className="mt-8">
            <h3 className="t-title">Folgen dir</h3>
            <ul className="mt-1">
              {world.followers.map((user) => (
                <PersonRow key={user.id} user={user} onOpen={() => open(user)}>
                  <button type="button" disabled={busy === user.id} onClick={() => dropFollower(user)} aria-label={`${user.name} folgt dir nicht mehr`} className="t-meta-strong min-h-11 shrink-0 rounded-full bg-surface px-4 text-ink active:bg-line">
                    Entfernen
                  </button>
                </PersonRow>
              ))}
            </ul>
          </section>
        )}
      </div>
    </Sheet>
  );
}
