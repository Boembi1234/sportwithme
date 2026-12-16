import { CheckCircle } from "@phosphor-icons/react";
import { useState } from "react";
import europe from "../data/geo/europe.json";
import germany from "../data/geo/germany.json";
import { countryProgress, REGIONS } from "../domain/regions";
import { SwissMap } from "./SwissMap";

/** Deutschland mit Bundesländern; gesammelte in der Akzentfarbe */
function GermanyMap({ have }: { have: Set<string> }) {
  return (
    <svg
      viewBox={`0 0 ${germany.width} ${germany.height}`}
      role="img"
      aria-label={`Bundesländer: ${have.size} von 16`}
      className="mx-auto block w-3/4"
    >
      {germany.states.map((s) => (
        <path
          key={s.id}
          d={s.d}
          className={have.has(s.id) ? "fill-accent" : "fill-surface"}
          stroke="var(--color-paper)"
          strokeWidth="1"
          strokeLinejoin="round"
        />
      ))}
    </svg>
  );
}

/**
 * Sammlung nach Ländern: Europa oben (besucht hell, komplett rot), darunter
 * Karten der Länder, die eine Detailkarte haben. Ein Land ist freigeschaltet,
 * sobald man dort war; komplett, wenn alle Regionen gesammelt sind.
 */
export function CountryMaps({ keys }: { keys: Set<string> }) {
  const progress = countryProgress(keys);
  const byId = new Map(progress.countries.map((c) => [c.id, c]));
  const visited = progress.countries.filter((c) => c.visited || REGIONS[c.id]);
  // Länder mit Detailkarte immer zeigen, damit man weiss, was es zu holen gibt
  const [open, setOpen] = useState<string>("CH");
  const detail = byId.get(open)!;

  return (
    <div>
      <div className="flex items-baseline justify-between px-4">
        <h3 className="t-body-strong">Europa</h3>
        <span className="t-meta tabular text-ink-2">
          {progress.europe
            ? "Komplett"
            : `${progress.visited} von ${progress.countries.length} Ländern`}
        </span>
      </div>
      <div className="mt-2 overflow-hidden bg-surface">
        <svg
          viewBox={`0 0 ${europe.width} ${europe.height}`}
          role="img"
          aria-label={`Europa: ${progress.visited} Länder besucht`}
          className="block w-full"
        >
          {europe.countries.map((c) => {
            const p = byId.get(c.id);
            const fill = p?.complete
              ? "fill-accent"
              : p?.visited
                ? "fill-accent/40"
                : "fill-paper";
            return (
              <path
                key={c.id}
                d={c.d}
                className={fill}
                stroke="var(--color-line)"
                strokeWidth="0.5"
                strokeLinejoin="round"
              />
            );
          })}
        </svg>
      </div>

      {/* Länder: besucht oder mit Detailkarte, Fortschritt als Balken */}
      <ul className="no-scrollbar mt-3 flex gap-2 overflow-x-auto px-4 pb-1">
        {visited.map((c) => {
          const selectable = Boolean(REGIONS[c.id]);
          const active = selectable && open === c.id;
          const body = (
            <>
              <span className="flex items-center justify-between gap-2">
                <span className="t-meta-strong truncate">{c.name}</span>
                {c.complete && (
                  <CheckCircle
                    size={16}
                    weight="fill"
                    className="shrink-0 text-accent"
                    aria-label="komplett"
                  />
                )}
              </span>
              <span className="mt-2 block h-1.5 overflow-hidden rounded-full bg-line">
                <span
                  className="block h-full rounded-full bg-accent"
                  style={{ width: `${(c.have.length / c.of) * 100}%` }}
                />
              </span>
              <span className="t-caption tabular mt-1 block text-ink-2">
                {c.of > 1 ? `${c.have.length} von ${c.of}` : "besucht"}
              </span>
            </>
          );
          return (
            <li key={c.id} className="w-32 shrink-0">
              {selectable ? (
                <button
                  type="button"
                  aria-pressed={active}
                  onClick={() => setOpen(c.id)}
                  className={[
                    "block w-full rounded-md p-3 text-left",
                    active
                      ? "inset-ring-2 inset-ring-ink"
                      : "inset-ring inset-ring-line",
                  ].join(" ")}
                >
                  {body}
                </button>
              ) : (
                <span className="block rounded-md p-3 inset-ring inset-ring-line">
                  {body}
                </span>
              )}
            </li>
          );
        })}
      </ul>

      <div className="mt-4 flex items-baseline justify-between px-4">
        <h3 className="t-body-strong">{detail.name}</h3>
        <span className="t-meta tabular text-ink-2">
          {detail.complete
            ? "Komplett freigeschaltet"
            : `${detail.have.length} von ${detail.of} ${open === "CH" ? "Kantonen" : "Bundesländern"}`}
        </span>
      </div>
      <div className="mt-2 px-4">
        {open === "CH" ? (
          <SwissMap unlocked={keys} />
        ) : (
          <GermanyMap have={new Set(detail.have)} />
        )}
      </div>
    </div>
  );
}
