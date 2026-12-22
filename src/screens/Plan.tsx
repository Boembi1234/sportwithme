import { possessive } from "../domain/people";
import { joinableMeetup } from "./Matchday";
import { Check, MapPin } from "@phosphor-icons/react";
import { useState } from "react";
import { now } from "../domain/clock";
import { problemOf } from "../domain/rules";
import { showToast } from "../ui/Feedback";
import { formatDateShort, formatTime } from "../domain/dates";
import { isOver } from "../domain/reports";
import type { User } from "../domain/types";
import type { MatchInfo, Plan, PlanMember } from "../domain/world";
import { useAppData } from "../state/AppData";
import { useUi } from "../state/Ui";
import { Avatar } from "../ui/Avatar";
import { Button } from "../ui/Button";
import { Field } from "../ui/Field";
import { Sheet } from "../ui/Sheet";

const NOTE_MAX = 80;
const STATUS: Record<PlanMember["status"], string> = {
  organizer: "lädt ein",
  going: "kommt",
  open: "noch offen",
  declined: "kann nicht",
};

const firstName = (user: User) => user.name.split(" ")[0];

function join(parts: string[]) {
  if (parts.length <= 1) return parts.join("");
  return `${parts.slice(0, -1).join(", ")} und ${parts[parts.length - 1]}`;
}

/** «Jonas kommt, Sara noch offen» aus Sicht der angemeldeten Person */
export function planSummary(plan: Plan, me: User): string {
  const name = (u: User) => (u.id === me.id ? "du" : firstName(u));
  const coming = plan.members
    .filter((m) => m.status === "organizer" || m.status === "going")
    .map((m) => name(m.user));
  const open = plan.members
    .filter((m) => m.status === "open")
    .map((m) => name(m.user));
  const parts = [
    `${join(coming)} ${coming.length === 1 && coming[0] !== "du" ? "kommt" : "kommen"}`,
  ];
  if (open.length) parts.push(`${join(open)} noch offen`);
  if (plan.others)
    parts.push(
      `${plan.others} ${plan.others === 1 ? "weitere Person" : "weitere Personen"}`,
    );
  const text = parts.join(", ");
  return text.charAt(0).toUpperCase() + text.slice(1);
}

/** Eine Abmachung als Beitrag: Spiel, Treffpunkt, wer kommt, und meine Antwort, falls offen */
export function PlanCard({ plan }: { plan: Plan }) {
  const { world, answerInvitation } = useAppData();
  const { openMatch, openPlan } = useUi();
  const { info, organizer } = plan;
  const mineOrganizer = plan.mine === "organizer";
  // Lädt jemand zu seinem eigenen Spiel ein, ist es eine Einladung zum Zuschauen
  const plays = mineOrganizer
    ? info.ownMatch
    : info.friendsPlaying.some((u) => u.id === organizer.id);
  const members = plan.members.filter((m) => m.status !== "declined");
  return (
    <div className="card mx-4 mt-2 p-4">
      <button
        type="button"
        onClick={() =>
          mineOrganizer ? openPlan(info.match.id) : openMatch(info.match.id)
        }
        className="block w-full text-left"
      >
        <span className="flex items-start gap-4">
          {/* Datum wie auf einem Ticket */}
          <span className="flex w-14 shrink-0 flex-col items-center rounded-md bg-ink py-2 text-paper">
            <span className="t-caption font-semibold">
              {info.start
                .toLocaleDateString("de-CH", { weekday: "short" })
                .replace(".", "")}
            </span>
            <span className="t-title tabular">{info.start.getDate()}</span>
            <span className="t-caption tabular">{formatTime(info.start)}</span>
          </span>
          <span className="min-w-0 flex-1">
            <span className="t-meta block truncate text-ink-2">
              {mineOrganizer
                ? plays
                  ? "Du spielst und hast eingeladen"
                  : "Du lädst ein"
                : plays
                  ? `${firstName(organizer)} spielt und lädt dich ein`
                  : `${firstName(organizer)} lädt ein`}
            </span>
            <span className="t-body-strong block truncate">
              {info.home.name}
            </span>
            <span className="t-body-strong block truncate">
              {info.away.name}
            </span>
            <span className="t-meta block truncate text-ink-2">
              {info.venue.name}
            </span>
          </span>
        </span>
        {plan.note && (
          <span className="t-body mt-3 flex items-start gap-2">
            <MapPin
              size={20}
              weight="fill"
              aria-hidden
              className="mt-0.5 shrink-0 text-accent"
            />
            {plan.note}
          </span>
        )}
        {/* Wer kommt: Häkchen statt Satz */}
        <span
          className="mt-3 flex gap-3"
          aria-label={planSummary(plan, world.me)}
        >
          {members.map((m) => {
            const coming = m.status === "organizer" || m.status === "going";
            return (
              <span
                key={m.user.id}
                aria-hidden
                className="flex w-11 flex-col items-center"
              >
                <span className="relative">
                  <span className={coming ? "" : "opacity-40"}>
                    <Avatar user={m.user} />
                  </span>
                  {coming && (
                    <span className="absolute -bottom-0.5 -right-0.5 grid size-4 place-items-center rounded-full bg-fan text-paper ring-2 ring-paper">
                      <Check size={10} weight="bold" />
                    </span>
                  )}
                </span>
                <span className="t-caption mt-1 w-full truncate text-center text-ink-2">
                  {m.user.id === world.me.id ? "Du" : firstName(m.user)}
                </span>
              </span>
            );
          })}
          {plan.others > 0 && (
            <span className="t-meta self-start pt-2 text-ink-2">
              +{plan.others}
            </span>
          )}
        </span>
      </button>
      {plan.mine === "open" && (
        <div className="mt-3 flex gap-2">
          <Button
            variant="primary"
            onClick={() => answerInvitation(info.match.id, organizer.id, "going")}
          >
            Zusagen
          </Button>
          <Button
            variant="secondary"
            onClick={() => answerInvitation(info.match.id, organizer.id, "declined")}
          >
            Absagen
          </Button>
        </div>
      )}
    </div>
  );
}

function Body({ info }: { info: MatchInfo }) {
  const { world, invite, joinMeetup } = useAppData();
  const { closePlan } = useUi();
  // Eigenes Spiel: Freunde zum Zuschauen einladen statt abmachen
  const own = info.ownMatch;
  const joinable = own ? null : joinableMeetup(info);
  const mine = world.plans.find(
    (p) => p.info.match.id === info.match.id && p.mine === "organizer",
  );
  const [note, setNote] = useState(mine?.note ?? "");
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [saving, setSaving] = useState(false);
  const statusOf = new Map(
    mine?.members.map((m) => [m.user.id, m.status]) ?? [],
  );
  // Wer selbst spielt, braucht keine Einladung; einladen lassen sich nur Freunde
  const friends = world.friends.filter(
    (u) => !u.viaTeam && !u.followed && !info.friendsPlaying.some((p) => p.id === u.id),
  );
  const selectable = friends.filter((u) => !statusOf.has(u.id));
  const noteChanged = note.trim() !== (mine?.note ?? "");
  const ready = picked.size > 0 || (mine && noteChanged);

  function toggle(id: string) {
    setPicked((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  async function save() {
    setSaving(true);
    try {
      await invite(
        info.match.id,
        [...picked],
        noteChanged || !mine ? note : undefined,
      );
      closePlan();
    } catch (error) {
      showToast(problemOf(error, "Das hat nicht geklappt. Prüfe die Verbindung und versuch es nochmals."));
    }
    setSaving(false);
  }

  return {
    body: (
      <div className="px-4 pb-8">
        <h2 className="t-display">Einladen</h2>
        {own && (
          <p className="t-body mt-3">
            Du spielst. Wer zusagt, siehst du im Spiel unter «Deine Fans».
          </p>
        )}
        {joinable && !mine && (
          <p className="t-body mt-3">
            {joinable.organizer.name.split(" ")[0]} hat schon einen Treffpunkt
            {joinable.note ? `: ${joinable.note}` : "."} Tritt bei oder wähle
            Freunde für einen eigenen.
          </p>
        )}
        <p className="t-meta mt-1 text-ink-2">
          {info.home.name} gegen {info.away.name}, {formatDateShort(info.start)}
          , {formatTime(info.start)}
        </p>
        <Field
          label={own ? "Nachricht (optional)" : "Treffpunkt (optional)"}
          placeholder={own ? "z. B. Nachher Bier im Clubhaus" : `z. B. ${formatTime(new Date(info.start.getTime() - 30 * 60_000))} beim Haupteingang`}
          maxLength={NOTE_MAX}
          value={note}
          onChange={(e) => setNote(e.target.value)}
        />
        <div className="mt-8 flex items-center justify-between gap-4">
          <h3 className="t-title">Wen einladen?</h3>
          {own && selectable.length > 1 && (
            <button
              type="button"
              onClick={() =>
                setPicked(
                  picked.size === selectable.length
                    ? new Set()
                    : new Set(selectable.map((u) => u.id)),
                )
              }
              className="t-meta-strong h-11 text-ink-2 underline underline-offset-4"
            >
              {picked.size === selectable.length ? "Keine" : "Alle wählen"}
            </button>
          )}
        </div>
        {friends.length === 0 && (
          <p className="t-meta mt-1 text-ink-2">
            Noch niemand in deiner Crew. Lade zuerst Freunde ein.
          </p>
        )}
        <ul className="mt-1">
          {friends.map((user) => {
            const status = statusOf.get(user.id);
            const on = picked.has(user.id);
            return (
              <li key={user.id}>
                <button
                  type="button"
                  role="checkbox"
                  aria-checked={status ? true : on}
                  disabled={Boolean(status)}
                  onClick={() => toggle(user.id)}
                  className="flex min-h-14 w-full items-center gap-3 py-2 text-left"
                >
                  <Avatar user={user} />
                  <span className="min-w-0 flex-1">
                    <span className="t-body-strong block truncate">
                      {user.name}
                    </span>
                    {status ? (
                      <span className="t-meta block text-ink-2">
                        {own && status === "open" ? "eingeladen, noch offen" : STATUS[status]}
                      </span>
                    ) : (
                      info.friendsGoing.some((u) => u.id === user.id) && (
                        <span className="t-meta block text-ink-2">
                          geht schon hin
                        </span>
                      )
                    )}
                  </span>
                  {!status && (
                    <span
                      aria-hidden
                      className={[
                        "grid size-6 place-items-center rounded-full",
                        on
                          ? "bg-ink text-paper"
                          : "inset-ring-2 inset-ring-ink-3",
                      ].join(" ")}
                    >
                      {on && <Check size={16} weight="bold" />}
                    </span>
                  )}
                </button>
              </li>
            );
          })}
        </ul>
      </div>
    ),
    footer: joinable && !mine && picked.size === 0 ? (
      <Button
        variant="primary"
        disabled={saving}
        onClick={async () => {
          setSaving(true);
          await joinMeetup(info.match.id, joinable.organizer.id);
          setSaving(false);
          closePlan();
        }}
      >
        {possessive(joinable.organizer.name.split(" ")[0])} Treffpunkt beitreten
      </Button>
    ) : (
      <Button variant="primary" disabled={!ready || saving} onClick={save}>
        {saving
          ? "Wird gesendet …"
          : picked.size > 0
            ? picked.size === 1
              ? "1 Freund einladen"
              : `${picked.size} Freunde einladen`
            : mine
              ? own
                ? "Nachricht speichern"
                : "Treffpunkt speichern"
              : "Freunde wählen"}
      </Button>
    ),
  };
}

function PlanContent({ info }: { info: MatchInfo }) {
  return Body({ info });
}

/** Mit Freunden zu einem Spiel abmachen: Treffpunkt festlegen, Freunde einladen */
export function PlanSheet() {
  const { world } = useAppData();
  const { planMatchId, closePlan } = useUi();
  const current = planMatchId
    ? (world.matchById.get(planMatchId) ?? null)
    : null;
  const [last, setLast] = useState<MatchInfo | null>(current);
  if (current && current !== last) setLast(current);
  const info = current ?? last;
  if (!info) return null;
  return (
    <Inner
      key={info.match.id}
      info={info}
      open={current !== null && !isOver(info, now())}
      onClose={closePlan}
    />
  );
}

function Inner({
  info,
  open,
  onClose,
}: {
  info: MatchInfo;
  open: boolean;
  onClose(): void;
}) {
  const { body, footer } = PlanContent({ info });
  return (
    <Sheet
      open={open}
      onClose={onClose}
      label={`Einladen: ${info.home.name} gegen ${info.away.name}`}
      footer={footer}
    >
      {body}
    </Sheet>
  );
}
