import geo from "../data/geo/cantons.json";
import type { Venue } from "../domain/types";

const { minLon, maxLat, k, factor } = geo.projection;

/** Bild für Beiträge ohne Foto: die Schweiz, die Halle als roter Punkt */
export function VenueMap({
  venue,
  children,
  flush = false,
}: {
  venue: Venue;
  children?: React.ReactNode;
  /** Ohne Rand-Ausgleich, wenn die Karte schon randlos sitzt */
  flush?: boolean;
}) {
  const x = (venue.lng - minLon) * k * factor;
  const y = (maxLat - venue.lat) * factor;
  // Ausschnitt um die Halle, damit jedes Bild anders aussieht
  const w = 150;
  const h = 84;
  const vx = Math.min(Math.max(x - w / 2, 0), geo.width - w);
  // Punkt im oberen Drittel, unten liegt das Resultat
  const vy = Math.min(Math.max(y - h / 3, 0), geo.height - h);
  return (
    <span
      className={[
        "relative block overflow-hidden bg-surface",
        flush ? "" : "-mx-4 mt-3",
      ].join(" ")}
    >
      <svg
        viewBox={`${vx} ${vy} ${w} ${h}`}
        role="img"
        aria-label={`${venue.name}, ${venue.city}`}
        className="block w-full"
      >
        {geo.cantons.map((canton) => (
          <path
            key={canton.id}
            d={canton.d}
            className={canton.id === venue.canton ? "fill-paper" : "fill-line"}
            stroke="var(--color-ink-3)"
            strokeWidth="0.4"
            strokeLinejoin="round"
          />
        ))}
        {geo.lakes.map((d, i) => (
          <path key={i} d={d} className="fill-ink-3 opacity-40" />
        ))}
        <circle cx={x} cy={y} r="7" className="fill-accent opacity-20" />
        <circle
          cx={x}
          cy={y}
          r="2.6"
          className="fill-accent"
          stroke="var(--color-paper)"
          strokeWidth="0.8"
        />
      </svg>
      <span className="t-meta-strong absolute left-4 top-3 max-w-[60%] truncate rounded-sm bg-paper px-2 py-1">
        {venue.name}
      </span>
      {children}
    </span>
  );
}
