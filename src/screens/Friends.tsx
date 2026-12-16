import { FeedPosts } from "./CrewScreen";
import { t } from "../i18n";
import { DotsThree, Flag, Prohibit, UserPlus } from "@phosphor-icons/react";
import { useState } from "react";
import { account, dataSource } from "../data";
import { now } from "../domain/clock";
import { isOver } from "../domain/reports";
import type { User } from "../domain/types";
import { useAppData } from "../state/AppData";
import { useUi } from "../state/Ui";
import { Avatar } from "../ui/Avatar";
import { Button } from "../ui/Button";
import { MatchRow } from "../ui/MatchRow";
import { Sheet } from "../ui/Sheet";
import { friendUrl, inviteUrl } from "./Account";

import { PlayerProfile } from "../ui/PlayerProfile";
import { leaderboard, mainLabel, ranks, type BoardKind } from "../domain/leaderboard";
import { Chip } from "../ui/Chip";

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
function Requests() {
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
            <Avatar user={user} />
            <span className="t-body-strong min-w-0 flex-1 truncate">
              {user.name}
            </span>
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

/** Profil eines Freundes: gleich aufgebaut wie das eigene, dazu «Gemeinsam» */
export function FriendSheet() {
  const { world, block, reportContent } = useAppData();
  const { friendId, closeFriend, openMatch } = useUi();
  const current = friendId
    ? (world.friends.find((u) => u.id === friendId) ?? null)
    : null;
  // Inhalt bleibt während der Ausblendung stehen
  const [last, setLast] = useState<User | null>(current);
  const [menu, setMenu] = useState(false);
  const [notice, setNotice] = useState("");
  const [postsShown, setPostsShown] = useState(POSTS);
  if (current && current.id !== last?.id) {
    setLast(current);
    setPostsShown(POSTS);
  }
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
  // Beiträge der Person: eigene Spielberichte und Check-ins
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
                if (!window.confirm(`${first} blockieren? Ihr seht einander danach nicht mehr, und die Freundschaft endet.`)) return;
                await block(user.id, true);
                setMenu(false);
                closeFriend();
              }}
              className="t-body flex h-11 w-full items-center gap-3 rounded-sm px-2 text-left active:bg-line"
            >
              <Prohibit size={20} aria-hidden /> Blockieren
            </button>
          </div>
        )}
        {notice && (
          <p role="status" className="t-meta mx-4 mb-4 rounded-md bg-surface p-3">
            {notice}
          </p>
        )}
        <PlayerProfile
          key={user.id}
          world={world}
          user={user}
          onOpenMatch={close}
          posts={
        <section className="pt-2">
          {posts.length === 0 ? (
            <p className="t-meta mt-4 px-4 text-ink-2">
              {first} hat noch keine Resultate und Check-ins geteilt.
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
          }
        />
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
    const code = await dataSource.getInviteCode?.().catch(() => null);
    const url = code ? inviteUrl(code) : friendUrl(account!.id);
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
        <Requests />
        {friends.length > 0 && (
          <Boards
            onOpen={(user) => {
              closeFriends();
              openFriend(user.id);
            }}
          />
        )}
        {friends.length > 0 && (
          <h3 className="t-title mt-8">Alle ({friends.length})</h3>
        )}
        <ul className="mt-2">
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
