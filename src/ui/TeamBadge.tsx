/** Wappen-Ersatz: Kürzel aus dem Vereinsnamen, ohne Zusätze wie UHC oder FC */
const NOISE = new Set([
  "UHC",
  "UHT",
  "UH",
  "FC",
  "HC",
  "EHC",
  "SC",
  "VBC",
  "VC",
  "BC",
  "TV",
  "STV",
  "TSV",
  "SV",
  "HV",
  "Unihockey",
  "Floorball",
  "Volley",
  "Handball",
]);

export function teamInitials(name: string): string {
  const words = name
    .split(/[\s-]+/)
    .filter((w) => w && !NOISE.has(w) && /^\p{L}/u.test(w));
  const pick = words.length ? words : name.split(/\s+/);
  return (
    pick.length === 1 ? pick[0].slice(0, 2) : pick[0][0] + pick[1][0]
  ).toUpperCase();
}

export function TeamBadge({
  name,
  muted = false,
  crestUrl,
  color,
  size = 36,
}: {
  name: string;
  muted?: boolean;
  /** Wappen; ohne Wappen stehen die Initialen */
  crestUrl?: string;
  /** Vereinsfarbe als Hintergrund der Initialen */
  color?: string;
  size?: 36 | 64;
}) {
  const box = size === 64 ? "size-16 rounded-lg t-title" : "size-9 rounded-md t-meta-strong";
  if (crestUrl)
    return (
      <img
        src={crestUrl}
        alt=""
        className={["shrink-0 bg-paper object-contain", box].join(" ")}
      />
    );
  if (color && !muted)
    return (
      <span
        aria-hidden
        style={{ backgroundColor: color }}
        className={["grid shrink-0 place-items-center text-paper", box].join(" ")}
      >
        {teamInitials(name)}
      </span>
    );
  return (
    <span
      aria-hidden
      className={[
        "grid shrink-0 place-items-center",
        box,
        muted ? "bg-surface text-ink-2" : "bg-ink text-paper",
      ].join(" ")}
    >
      {teamInitials(name)}
    </span>
  );
}
