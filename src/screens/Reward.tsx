import { CheckCircle, ShareNetwork } from "@phosphor-icons/react";
import { useEffect, useState } from "react";
import { myBadges } from "../domain/badges";
import { scoreLabel } from "../ui/ScoreBreakdown";
import { useAppData } from "../state/AppData";
import { useUi } from "../state/Ui";
import { Button } from "../ui/Button";
import { Stamp } from "../ui/Stamp";
import { useCountUp } from "../ui/useCountUp";

/** Der Moment nach dem Einchecken: Stempel, Punkte, was neu dazukam */
export function Reward() {
  const { reward, closeReward, openShare } = useUi();
  const { world } = useAppData();
  const [shown, setShown] = useState(0);
  const entry = reward
    ? world.standings
        .get(world.me.id)
        ?.checkIns.find((c) => c.checkIn.matchId === reward.matchId)
    : undefined;
  const total = useCountUp(entry?.score.total ?? 0, !!entry);

  // Die Zeilen erscheinen nacheinander, nach dem Stempel
  useEffect(() => {
    if (!reward) return;
    setShown(0);
    const reduced = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    if (reduced) {
      setShown(99);
      return;
    }
    const timer = window.setInterval(() => setShown((n) => n + 1), 220);
    return () => window.clearInterval(timer);
  }, [reward]);

  if (!reward || !entry) return null;
  const info = world.matchById.get(reward.matchId)!;
  const { score } = entry;
  const badges = myBadges(world);
  const earned = badges.filter(
    (b) => b.earned && !reward.before.includes(b.id),
  );
  // Das nächste Abzeichen: das, dem am wenigsten fehlt
  const next = badges
    .filter((b) => !b.earned)
    .sort((a, b) => b.progress / b.target - a.progress / a.target)[0];
  const lines = score.lines;

  const reveal = (i: number) =>
    [
      "transition-[opacity,translate] duration-200 ease-out",
      shown > i ? "opacity-100" : "translate-y-2 opacity-0",
    ].join(" ");

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Eingecheckt"
      className="fixed inset-0 z-50 flex flex-col bg-paper pt-[env(safe-area-inset-top)]"
    >
      <div className="no-scrollbar flex-1 overflow-y-auto px-4 pt-12">
        <div className="flex justify-center">
          <Stamp
            venue={info.venue.name}
            city={info.venue.city}
            date={info.start}
            size={176}
            animate
          />
        </div>
        <p
          className="t-numeral mt-6 text-center text-accent"
          aria-label={`${score.total} Punkte`}
        >
          +{total}
        </p>
        <p className="t-meta text-center text-ink-2">
          {info.home.name} gegen {info.away.name}
        </p>

        <ul className="mt-8">
          {lines.map((line, i) => (
            <li
              key={line.key}
              className={[
                "flex h-11 items-center justify-between border-b border-line",
                reveal(i + 2),
              ].join(" ")}
            >
              <span className="t-body">{scoreLabel(line.key, info)}</span>
              <span className="t-body-strong tabular">+{line.points}</span>
            </li>
          ))}
        </ul>

        {earned.map((badge, i) => (
          <div
            key={badge.id}
            className={[
              "mt-6 flex items-center gap-3 rounded-md bg-accent-tint p-4",
              reveal(lines.length + 3 + i),
            ].join(" ")}
          >
            <CheckCircle
              size={32}
              weight="fill"
              className="shrink-0 text-accent"
              aria-hidden
            />
            <div>
              <p className="t-body-strong">Abzeichen: {badge.title}</p>
              <p className="t-meta text-ink-2">{badge.description}</p>
            </div>
          </div>
        ))}

        {next && (
          <div
            className={["mt-6", reveal(lines.length + 3 + earned.length)].join(
              " ",
            )}
          >
            <p className="t-meta-strong flex justify-between">
              <span>Nächstes Abzeichen: {next.title}</span>
              <span className="tabular text-ink-2">
                {next.progress} von {next.target}
              </span>
            </p>
            <div className="mt-2 h-2 overflow-hidden rounded-full bg-surface">
              <div
                className="h-full rounded-full bg-ink transition-[width] duration-500 ease-out"
                style={{ width: `${(next.progress / next.target) * 100}%` }}
              />
            </div>
            <p className="t-meta mt-1 text-ink-2">{next.description}</p>
          </div>
        )}
      </div>
      <div className="flex gap-2 px-4 pb-[max(16px,env(safe-area-inset-bottom))] pt-2">
        <Button className="flex-1" onClick={closeReward}>
          Zum Feed
        </Button>
        <Button
          variant="primary"
          className="flex-1"
          icon={<ShareNetwork size={20} aria-hidden />}
          onClick={() => {
            const id = reward.matchId;
            closeReward();
            openShare(id);
          }}
        >
          Teilen
        </Button>
      </div>
    </div>
  );
}
