import { Camera } from "@phosphor-icons/react";
import { useRef, useState } from "react";
import { account } from "../data";
import { shrinkPhoto } from "../domain/photo";
import { useAppData } from "../state/AppData";
import { Avatar } from "../ui/Avatar";
import { Button } from "../ui/Button";
import { Sheet } from "../ui/Sheet";

const DONE_KEY = "sportwithme:photo-step";

/** Nach der Anmeldung einmal fragen: Foto fürs Profil, freiwillig */
export function PhotoStep() {
  const { world, updateProfile } = useAppData();
  const [open, setOpen] = useState(
    () =>
      Boolean(account) &&
      !world.me.avatarUrl &&
      localStorage.getItem(DONE_KEY) !== "1",
  );
  const [busy, setBusy] = useState(false);
  const file = useRef<HTMLInputElement>(null);

  function done() {
    localStorage.setItem(DONE_KEY, "1");
    setOpen(false);
  }

  return (
    <Sheet open={open} onClose={done} label="Foto hinzufügen">
      <div className="px-4 pb-8">
        <div className="flex items-center gap-4">
          <Avatar user={world.me} size={64} />
          <h2 className="t-display">Hallo {world.me.name.split(" ")[0]}</h2>
        </div>
        <p className="t-body mt-4">
          Mit Foto erkennen dich deine Teamkollegen und Freunde im Feed und im
          Kader.
        </p>
        <input
          ref={file}
          type="file"
          accept="image/*"
          className="sr-only"
          onChange={async (e) => {
            const chosen = e.target.files?.[0];
            if (!chosen) return;
            setBusy(true);
            await updateProfile({ avatar: await shrinkPhoto(chosen, 512) }).catch(
              () => undefined,
            );
            setBusy(false);
            done();
          }}
        />
        <Button
          variant="primary"
          className="mt-6"
          disabled={busy}
          icon={<Camera size={20} aria-hidden />}
          onClick={() => file.current?.click()}
        >
          {busy ? "Wird gespeichert …" : "Foto wählen"}
        </Button>
        <Button variant="quiet" className="mt-2" onClick={done}>
          Später
        </Button>
      </div>
    </Sheet>
  );
}
