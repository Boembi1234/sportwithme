import { Barbell, Binoculars, ChatCircle, DotsThree, Trophy, TShirt } from "@phosphor-icons/react";
import { formatDateShort } from "../domain/dates";
import type { User } from "../domain/types";
import type { CommentEntry } from "../domain/world";
import { Avatar, AvatarStack } from "./Avatar";
import { ApplauseButton, type ApplauseState } from "./ReportBody";
import type { MenuTarget } from "./ReportMenu";

const firstName = (user: User) => user.name.split(" ")[0];

export type Tone = "win" | "loss" | "draw" | "fan" | "neutral";

export const TEXT: Record<Tone, string> = {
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

const ROLE = {
  played: { icon: TShirt, label: "Gespielt" },
  watched: { icon: Binoculars, label: "Zugeschaut" },
  trained: { icon: Barbell, label: "Training" },
  competed: { icon: Trophy, label: "Wettkampf" },
};
export type PostRole = keyof typeof ROLE;

/** Kopf jeder Karte: wer und in welcher Rolle (Farbe und Icon) */
export function CardHead({
  people,
  name,
  role,
  tone,
  when,
}: {
  people: User[];
  name: string;
  role: PostRole;
  tone: Tone;
  when: Date;
}) {
  const { icon: RoleIcon, label } = ROLE[role];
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
            {label}
          </span>
          <span>{formatDateShort(when)}</span>
        </span>
      </span>
    </span>
  );
}

/** ⋯ oben rechts auf einer Karte; liegt neben, nicht im Karten-Knopf */
export function MenuButton({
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
export function CommentPreview({ comments, me }: { comments: CommentEntry[]; me: User }) {
  const last = comments.slice(-2);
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
export function CardActions({
  applause,
  onShare,
  comments,
  onComments,
}: {
  applause?: ApplauseState & { onToggle(on: boolean): void };
  onShare?(): void;
  comments: number;
  /** Ohne Freundschaft gibt es keine Kommentare */
  onComments?(): void;
}) {
  return (
    <div className="flex items-center gap-2 px-4 pb-1">
      {applause && <ApplauseButton state={applause} onToggle={applause.onToggle} onShare={onShare} />}
      {onComments && (
        <button
          type="button"
          onClick={onComments}
          className="t-meta-strong ml-auto flex h-11 items-center gap-2 rounded-full px-2 text-ink-2 active:bg-surface"
        >
          <ChatCircle size={20} aria-hidden />
          {comments > 2 ? `Alle ${comments} Kommentare` : comments > 0 ? "Antworten" : "Kommentieren"}
        </button>
      )}
    </div>
  );
}
