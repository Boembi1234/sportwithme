import { CheckCircle } from "@phosphor-icons/react";
import { useEffect, useState } from "react";
import type europeJson from "../data/geo/europe.json";
import type germanyJson from "../data/geo/germany.json";

type Geo = { europe: typeof europeJson; germany: typeof germanyJson };
let cache: Geo | null = null;

/** Die Pfade sind gross: erst laden, wenn die Karte zu sehen ist */
function useGeo(): Geo | null {
  const [geo, setGeo] = useState(cache);
  useEffect(() => {
    if (cache) return;
    Promise.all([
      import("../data/geo/europe.json"),
      import("../data/geo/germany.json"),
    ]).then(([e, g]) => {
      cache = { europe: e.default, germany: g.default };
      setGeo(cache);
    });
  }, []);
  return geo;
}
import { countryProgress, REGIONS } from "../domain/regions";
import { SwissMap } from "./SwissMap";

/** Deutschland mit Bundesländern; gesammelte in der Akzentfarbe */
function GermanyMap({
  have,
  germany,
}: {
  have: Set<string>;
  germany: typeof germanyJson;
}) {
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
  const geo = useGeo();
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
        {geo ? (
          <svg
            viewBox={`0 0 ${geo.europe.width} ${geo.europe.height}`}
            role="img"
            aria-label={`Europa: ${progress.visited} Länder besucht`}
            className="block w-full"
          >
            {geo.europe.countries.map((c) => {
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
        ) : (
          <div className="aspect-[358/342]" />
        )}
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
          geo && (
            <GermanyMap have={new Set(detail.have)} germany={geo.germany} />
          )
        )}
      </div>
    </div>
  );
}
