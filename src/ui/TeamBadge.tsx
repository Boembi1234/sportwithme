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
}: {
  name: string;
  muted?: boolean;
}) {
  return (
    <span
      aria-hidden
      className={[
        "t-meta-strong grid size-9 shrink-0 place-items-center rounded-md",
        muted ? "bg-surface text-ink-2" : "bg-ink text-paper",
      ].join(" ")}
    >
      {teamInitials(name)}
    </span>
  );
}
