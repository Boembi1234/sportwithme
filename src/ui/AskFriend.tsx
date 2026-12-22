import { UserPlus } from "@phosphor-icons/react";
import { useState } from "react";
import type { User } from "../domain/types";
import { useAppData } from "../state/AppData";
import { Button } from "./Button";
import { showToast } from "./Feedback";

/** Freundschaft anfragen, oder annehmen, falls die Person schon gefragt hat */
export function AskFriend({ user, wide }: { user: User; wide?: boolean }) {
  const { world, requestFriend } = useAppData();
  const [busy, setBusy] = useState(false);
  const first = user.name.split(" ")[0];
  const asked = world.friendRequests.outgoing.includes(user.id);
  const waiting = world.friendRequests.incoming.some((u) => u.id === user.id);

  async function ask() {
    setBusy(true);
    try {
      const status = await requestFriend(user.id);
      showToast(status === "accepted" ? `Du und ${first} seid jetzt befreundet.` : `Anfrage an ${first} geschickt.`);
    } catch {
      showToast("Das hat nicht geklappt. Prüfe die Verbindung und versuch es nochmals.");
    }
    setBusy(false);
  }

  if (asked && wide) return <p className="t-body-strong py-3 text-center text-ink-2">Anfrage geschickt</p>;
  if (asked) return <span className="t-meta shrink-0 text-ink-2">Angefragt</span>;
  if (wide)
    return (
      <Button variant="primary" icon={<UserPlus size={20} aria-hidden />} disabled={busy} onClick={ask}>
        {waiting ? "Anfrage annehmen" : "Freundschaft anfragen"}
      </Button>
    );
  return (
    <button
      type="button"
      disabled={busy}
      onClick={ask}
      aria-label={waiting ? `Anfrage von ${user.name} annehmen` : `${user.name} als Freund anfragen`}
      className="t-meta-strong min-h-11 shrink-0 rounded-full bg-surface px-4 text-ink active:bg-line"
    >
      {waiting ? "Annehmen" : "Anfragen"}
    </button>
  );
}
