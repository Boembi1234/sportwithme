import { useEffect, useRef, useState } from "react";
import { recap, seasonParam } from "../domain/recap";
import type { Recap } from "../domain/recap";
import { drawRecap } from "../share/recap";
import { toBlob, type CardFormat } from "../share/card";
import { useAppData } from "../state/AppData";
import { useUi } from "../state/Ui";
import { Button } from "../ui/Button";
import { Chip } from "../ui/Chip";
import { Sheet } from "../ui/Sheet";

function Body({ data }: { data: Recap }) {
  const { world } = useAppData();
  const canvas = useRef<HTMLCanvasElement>(null);
  const [format, setFormat] = useState<CardFormat>("story");
  const [message, setMessage] = useState("");
  const path = `/rueckblick/${seasonParam(data.season)}`;
  const url = `${window.location.origin}${path}`;

  useEffect(() => {
    if (canvas.current)
      void drawRecap(
        canvas.current,
        data,
        world.me.name,
        format,
        `${window.location.host}${path}`,
      );
  }, [data, format, path, world.me.name]);

  async function share() {
    const blob = await toBlob(canvas.current!);
    const file = new File([blob], `sportwithme-${seasonParam(data.season)}.png`, {
      type: "image/png",
    });
    const text = `Meine Saison ${data.label} auf Sportwithme`;
    try {
      if (navigator.canShare?.({ files: [file] })) {
        await navigator.share({ files: [file], text: `${text}\n${url}` });
        return;
      }
    } catch (error) {
      if ((error as DOMException).name === "AbortError") return;
    }
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = file.name;
    link.click();
    URL.revokeObjectURL(link.href);
    setMessage("Bild gespeichert.");
  }

  return (
    <div className="px-4 pb-8">
      <h2 className="t-display">Saison {data.label}</h2>
      {data.games === 0 ? (
        <p className="t-body mt-3 text-ink-2">
          In dieser Saison hast du noch kein eigenes Spiel gepostet. Poste
          deine Resultate, dann füllt sich dein Rückblick.
        </p>
      ) : (
        <>
          <dl className="mt-4 grid grid-cols-2 gap-x-4 gap-y-4">
            {(
              [
                ["Spiele", data.games],
                [data.mainLabel, data.mainValue],
                ["Hallen", data.venues],
                ["Längste Serie", data.longestStreak],
              ] as const
            ).map(([label, value]) => (
              <div key={label} className="border-t border-line pt-2">
                <dt className="t-meta text-ink-2">{label}</dt>
                <dd className="t-numeral tabular">{value}</dd>
              </div>
            ))}
          </dl>
          {data.best && (
            <p className="t-body mt-4">
              Bestes Spiel: gegen {data.best.opponent.name}
              {data.bestLine && `, ${data.bestLine}`}
            </p>
          )}
          <div className="mt-6 flex items-center justify-between">
            <h3 className="t-title">Als Bild</h3>
            <div className="flex gap-2">
              <Chip
                active={format === "story"}
                onToggle={() => setFormat("story")}
              >
                Hochkant
              </Chip>
              <Chip
                active={format === "square"}
                onToggle={() => setFormat("square")}
              >
                Quadrat
              </Chip>
            </div>
          </div>
          <div className="mt-3 flex justify-center bg-surface py-4">
            <canvas
              ref={canvas}
              role="img"
              aria-label={`Saison-Rückblick ${data.label}`}
              className={[
                "bg-ink",
                format === "story" ? "h-80 w-45" : "size-64",
              ].join(" ")}
            />
          </div>
          <Button variant="primary" className="mt-4" onClick={share}>
            Rückblick teilen
          </Button>
          {message && (
            <p className="t-meta mt-2 text-ink-2" role="status">
              {message}
            </p>
          )}
        </>
      )}
    </div>
  );
}

/** Saison-Rückblick unter /rueckblick/:saison */
export function RecapSheet() {
  const { world } = useAppData();
  const { recapSeason, closeRecap } = useUi();
  const [last, setLast] = useState<number | null>(recapSeason);
  if (recapSeason !== null && recapSeason !== last) setLast(recapSeason);
  const season = recapSeason ?? last;
  if (season === null) return null;
  const data = recap(world, world.me.id, season);
  return (
    <Sheet
      open={recapSeason !== null}
      onClose={closeRecap}
      label={`Saison-Rückblick ${data.label}`}
    >
      <Body key={season} data={data} />
    </Sheet>
  );
}
