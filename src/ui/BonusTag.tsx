interface BonusTagProps {
  label: string
  points: number
  /** Rot nur für das, was ich selbst hole; bei Freunden neutral */
  tone?: 'mine' | 'neutral'
}

export function BonusTag({ label, points, tone = 'mine' }: BonusTagProps) {
  return (
    <span
      className={[
        't-caption tabular inline-flex h-6 items-center whitespace-nowrap rounded-sm px-2',
        tone === 'mine' ? 'bg-accent-tint text-accent-pressed' : 'bg-surface text-ink',
      ].join(' ')}
    >
      {label} +{points}
    </span>
  )
}
