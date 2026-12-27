import { Export, HandsClapping } from "@phosphor-icons/react";
import { REPORT_STATS } from "../domain/reports";
import type { User } from "../domain/types";
import type { MatchInfo } from "../domain/world";
import { Avatar, AvatarStack } from "./Avatar";

const firstName = (user: User) => user.name.split(" ")[0];

/**
 * Werte der Spielberichte zu einem Spiel. Ein Bericht steht als Kennzahlen-
 * Reihe, mehrere als Tabelle mit einer Zeile pro Person.
 */
export function ReportStats({
  info,
  me,
  compact = false,
}: {
  info: MatchInfo;
  me: User;
  compact?: boolean;
}) {
  const defs = REPORT_STATS[info.sport];
  const [only] = info.reports;
  if (info.reports.length === 1 && compact) {
    // Eine Zeile: Zahl gross, Bezeichnung klein. Nullwerte fallen weg,
    // ausser alle sind null; dann steht der erste Wert da.
    const nonZero = defs.filter((def) => (only.stats[def.key] ?? 0) !== 0);
    const shownDefs = nonZero.length ? nonZero : defs.slice(0, 1);
    return (
      <dl className="flex gap-5">
        {shownDefs.map((def) => {
          const n = only.stats[def.key] ?? 0;
          return (
            <div key={def.key} className="flex items-baseline gap-1">
              <dd className="t-title tabular">{n}</dd>
              <dt className="t-meta text-ink-2">{n === 1 ? def.one : def.short}</dt>
            </div>
          );
        })}
      </dl>
    );
  }
  if (info.reports.length === 1) {
    return (
      <dl className="flex gap-4">
        {defs.map((def) => (
          <div key={def.key} className="min-w-0 flex-1">
            <dt className="t-meta truncate text-ink-2">{def.label}</dt>
            <dd className="t-display tabular">{only.stats[def.key] ?? 0}</dd>
          </div>
        ))}
      </dl>
    );
  }
  return (
    <table className="w-full border-collapse">
      <thead>
        <tr className="t-caption text-ink-2">
          <th scope="col" className="pb-1 text-left font-medium">
            <span className="sr-only">Wer</span>
          </th>
          {defs.map((def) => (
            <th
              key={def.key}
              scope="col"
              className="w-16 pb-1 text-right font-medium"
            >
              {def.short}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {info.reports.map((report) => (
          <tr key={report.user.id} className="border-t border-line">
            <th scope="row" className="py-2 text-left font-normal">
              <span className="flex items-center gap-2">
                <Avatar user={report.user} size={24} playing />
                <span className="t-meta-strong truncate">
                  {report.user.id === me.id ? "Du" : firstName(report.user)}
                </span>
              </span>
            </th>
            {defs.map((def) => (
              <td
                key={def.key}
                className="t-body-strong tabular w-16 py-2 text-right"
              >
                {report.stats[def.key] ?? 0}
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

/** Notizen der Berichte; bei mehreren steht der Name davor */
export function ReportNotes({ info, me }: { info: MatchInfo; me: User }) {
  const notes = info.reports.filter((r) => r.note);
  if (notes.length === 0) return null;
  const named = info.reports.length > 1;
  return (
    <span className="mt-3 block space-y-1">
      {notes.map((report) => (
        <span key={report.user.id} className="t-body block">
          {named && (
            <span className="t-body-strong">
              {report.user.id === me.id ? "Du" : firstName(report.user)}:{" "}
            </span>
          )}
          {report.note}
        </span>
      ))}
    </span>
  );
}

/** Applaus an einem Beitrag: wie viele, ob ich dabei bin, und wer davon mir bekannt ist */
export interface ApplauseState {
  count: number;
  mine: boolean;
  people: User[];
}

/** Applaus für einen Beitrag, das Gegenstück zum Schulterklopfen */
export function ApplauseButton({
  state,
  onToggle,
  onShare,
}: {
  state: ApplauseState;
  onToggle(on: boolean): void;
  onShare?(): void;
}) {
  const { count, mine, people } = state;
  return (
    <span className="flex items-center gap-2">
      <button
        type="button"
        aria-pressed={mine}
        aria-label={
          mine
            ? `Applaus zurücknehmen, ${count} bisher`
            : `Applaudieren, ${count} bisher`
        }
        onClick={() => onToggle(!mine)}
        className={[
          "-ml-2 flex h-11 items-center gap-2 rounded-full px-2 active:bg-surface",
          mine ? "text-accent-pressed" : "text-ink-2",
        ].join(" ")}
      >
        <HandsClapping
          size={24}
          weight={mine ? "fill" : "regular"}
          className={mine ? "text-accent" : ""}
          aria-hidden
        />
        <span className="t-meta-strong tabular">
          {count > 0 ? count : "Applaus"}
        </span>
      </button>
      <AvatarStack
        size={24}
        people={people.map((user) => ({ user, playing: false }))}
      />
      {onShare && (
        <button
          type="button"
          aria-label="Spiel teilen"
          onClick={onShare}
          className="-mr-2 ml-auto grid size-11 place-items-center rounded-full text-ink-2 active:bg-surface"
        >
          <Export size={24} aria-hidden />
        </button>
      )}
    </span>
  );
}

/** Fotos der Berichte, randlos über die ganze Breite; mehrere lassen sich seitlich durchwischen */
export function ReportPhotos({ info, me }: { info: MatchInfo; me: User }) {
  const photos = info.reports.filter((r) => r.photo);
  if (photos.length === 0) return null;
  return (
    <span className="no-scrollbar -mx-4 mt-4 flex snap-x snap-mandatory gap-1 overflow-x-auto">
      {photos.map((report) => (
        <img
          key={report.user.id}
          src={report.photo}
          alt={`Foto von ${report.user.id === me.id ? "dir" : firstName(report.user)} zum Spiel ${info.home.name} gegen ${info.away.name}`}
          loading="lazy"
          className={[
            "aspect-[4/3] shrink-0 snap-center bg-surface object-cover",
            photos.length === 1 ? "w-full" : "w-[88%]",
          ].join(" ")}
        />
      ))}
    </span>
  );
}
