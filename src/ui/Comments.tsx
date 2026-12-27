import { DotsThree, PaperPlaneRight, Trash } from "@phosphor-icons/react";
import { useState } from "react";
import { problemOf } from "../domain/rules";
import type { CommentEntry } from "../domain/world";
import { useAppData } from "../state/AppData";
import { Avatar } from "./Avatar";
import { confirmAction } from "./Feedback";
import { ReportMenu, type MenuTarget } from "./ReportMenu";

const COMMENT_MAX = 500;

/** Kommentare zu einem Beitrag; eigene lassen sich löschen, fremde melden */
export function Comments({
  comments,
  onAdd,
  onDelete,
}: {
  comments: CommentEntry[];
  onAdd(text: string): Promise<void>;
  onDelete(id: string): Promise<void>;
}) {
  const { world } = useAppData();
  const [body, setBody] = useState("");
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState("");
  const [menu, setMenu] = useState<MenuTarget | null>(null);
  const text = body.trim();
  return (
    <section>
      <h3 className="t-title mt-8">
        {comments.length
          ? `${comments.length} ${comments.length === 1 ? "Kommentar" : "Kommentare"}`
          : "Kommentare"}
      </h3>
      <ul className="mt-1">
        {comments.map((c) => {
          const mine = c.user.id === world.me.id;
          return (
            <li key={c.id} className="flex gap-3 py-2">
              <Avatar user={c.user} size={24} />
              <p className="t-body min-w-0 flex-1 break-words">
                <span className="t-body-strong">
                  {mine ? "Du" : c.user.name.split(" ")[0]}
                </span>{" "}
                {c.body}
              </p>
              {!mine && (
                <button
                  type="button"
                  aria-label={`Kommentar von ${c.user.name} melden oder blockieren`}
                  onClick={() => setMenu({ user: c.user, type: "comment", id: c.id })}
                  className="-my-2 grid size-11 shrink-0 place-items-center rounded-full text-ink-2 active:bg-surface"
                >
                  <DotsThree size={24} aria-hidden />
                </button>
              )}
              {mine && (
                <button
                  type="button"
                  aria-label="Kommentar löschen"
                  onClick={async () => {
                    if (await confirmAction({ title: "Kommentar löschen?", action: "Löschen" }))
                      void onDelete(c.id);
                  }}
                  className="-my-2 grid size-11 shrink-0 place-items-center rounded-full text-ink-2 active:bg-surface"
                >
                  <Trash size={20} aria-hidden />
                </button>
              )}
            </li>
          );
        })}
      </ul>
      <form
        className="mt-2 flex items-end gap-2"
        onSubmit={async (e) => {
          e.preventDefault();
          if (!text) return;
          setBusy(true);
          setProblem("");
          try {
            await onAdd(text);
            setBody("");
          } catch (error) {
            setProblem(problemOf(error, "Der Kommentar liess sich nicht senden. Versuch es nochmals."));
          }
          setBusy(false);
        }}
      >
        <textarea
          aria-label="Kommentar schreiben"
          value={body}
          maxLength={COMMENT_MAX}
          rows={1}
          placeholder="Kommentieren"
          onChange={(e) => setBody(e.target.value)}
          className="t-body min-h-11 flex-1 resize-none rounded-md bg-surface px-3 py-2.5 outline-none focus-visible:ring-2 focus-visible:ring-ink"
        />
        <button
          type="submit"
          aria-label="Senden"
          disabled={!text || busy}
          className="grid size-11 shrink-0 place-items-center rounded-full bg-accent text-paper active:bg-accent-pressed disabled:bg-line disabled:text-ink-3"
        >
          <PaperPlaneRight size={20} weight="fill" aria-hidden />
        </button>
      </form>
      {body.length > COMMENT_MAX - 50 && (
        <p className="t-meta tabular mt-1 text-right text-ink-2">
          {body.length} von {COMMENT_MAX}
        </p>
      )}
      {problem && (
        <p role="alert" className="t-meta mt-2 text-fan-text">
          {problem}
        </p>
      )}
      <ReportMenu target={menu} onClose={() => setMenu(null)} />
    </section>
  );
}
