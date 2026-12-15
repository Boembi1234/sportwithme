export function BonusTag({ label, points }: { label: string; points: number }) {
  return (
    <span className="t-caption tabular inline-flex h-6 items-center whitespace-nowrap rounded-sm bg-accent-tint px-2 text-accent-pressed">
      {label} +{points}
    </span>
  )
}
