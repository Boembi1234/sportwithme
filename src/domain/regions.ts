import europe from "../data/geo/europe.json";
import germany from "../data/geo/germany.json";
import { CANTON_NAME } from "./cantons";
import type { Venue } from "./types";

/** Länder mit eigener Detailkarte: dort zählt jede Region einzeln */
export const REGIONS: Record<string, Record<string, string>> = {
  CH: CANTON_NAME,
  DE: Object.fromEntries(germany.states.map((s) => [s.id, s.name])),
};

/** Länder, die man in Europa sammeln kann */
export const COUNTRY_NAME: Record<string, string> = Object.fromEntries(
  europe.countries.filter((c) => c.collectable).map((c) => [c.id, c.name]),
);

export function countryOf(venue: Pick<Venue, "country">): string {
  return venue.country ?? "CH";
}

/** Schlüssel in der Sammlung: Kantone wie bisher ("ZH"), sonst "DE-BY" oder nur "IT" */
export function regionKey(venue: Pick<Venue, "country" | "canton">): string {
  const country = countryOf(venue);
  if (country === "CH") return venue.canton;
  return REGIONS[country] ? `${country}-${venue.canton}` : country;
}

/** Name der Region für Texte: "Kanton Zürich", "Bayern", "Italien" */
export function regionLabel(venue: Pick<Venue, "country" | "canton">): string {
  const country = countryOf(venue);
  if (country === "CH")
    return `Kanton ${CANTON_NAME[venue.canton] ?? venue.canton}`;
  return REGIONS[country]?.[venue.canton] ?? COUNTRY_NAME[country] ?? country;
}

export interface CountryProgress {
  id: string;
  name: string;
  /** Gesammelte Regionen; bei Ländern ohne Detailkarte 1 von 1 */
  have: string[];
  of: number;
  visited: boolean;
  complete: boolean;
}

/** Aus den gesammelten Regionen: welches Land wie weit, und ob Europa komplett ist */
export function countryProgress(keys: Set<string>): {
  countries: CountryProgress[];
  visited: number;
  complete: number;
  europe: boolean;
} {
  const countries = Object.entries(COUNTRY_NAME).map(([id, name]) => {
    const regions = REGIONS[id];
    const have = regions
      ? Object.keys(regions).filter((r) =>
          keys.has(id === "CH" ? r : `${id}-${r}`),
        )
      : keys.has(id)
        ? [id]
        : [];
    const of = regions ? Object.keys(regions).length : 1;
    return {
      id,
      name,
      have,
      of,
      visited: have.length > 0,
      complete: have.length === of,
    };
  });
  const visited = countries.filter((c) => c.visited).length;
  return {
    countries,
    visited,
    complete: countries.filter((c) => c.complete).length,
    europe: visited === countries.length,
  };
}
