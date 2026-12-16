import {
  Buildings,
  HandsClapping,
  Heart,
  Lightning,
  MapTrifold,
  Medal,
  Stamp as StampIcon,
  UsersThree,
  type Icon,
} from "@phosphor-icons/react";
import type { Badge, BadgeIcon } from "../domain/badges";

export const BADGE_ICON: Record<BadgeIcon, Icon> = {
  stamp: StampIcon,
  buildings: Buildings,
  medal: Medal,
  map: MapTrifold,
  heart: Heart,
  users: UsersThree,
  lightning: Lightning,
  hands: HandsClapping,
};

/** Abzeichen als Raster: erreichte farbig, offene grau mit Fortschrittsring */
export function BadgeGrid({ badges }: { badges: Badge[] }) {
  return (
    <ul className="grid grid-cols-4 gap-y-4 px-2">
      {badges.map((badge) => {
        const Glyph = BADGE_ICON[badge.icon];
        const share = badge.progress / badge.target;
        return (
          <li
            key={badge.id}
            className="flex flex-col items-center text-center"
            aria-label={`${badge.title}: ${badge.earned ? "erreicht" : `${badge.progress} von ${badge.target}`}`}
          >
            <span
              aria-hidden
              className="relative grid size-14 place-items-center rounded-full"
              style={
                badge.earned
                  ? undefined
                  : {
                      background: `conic-gradient(var(--color-ink) ${share * 360}deg, var(--color-line) 0)`,
                    }
              }
            >
              <span
                className={[
                  "grid size-12 place-items-center rounded-full",
                  badge.earned ? "bg-accent text-paper" : "bg-paper text-ink-3",
                ].join(" ")}
              >
                <Glyph size={24} weight={badge.earned ? "fill" : "regular"} />
              </span>
            </span>
            <span
              aria-hidden
              className={[
                "t-caption mt-1 block w-full truncate px-1",
                badge.earned ? "font-semibold text-ink" : "text-ink-2",
              ].join(" ")}
            >
              {badge.title}
            </span>
          </li>
        );
      })}
    </ul>
  );
}
