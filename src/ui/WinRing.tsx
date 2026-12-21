/** Anteil der Siege als Ring, mit der Zahl der Spiele in der Mitte */
export function WinRing({ won, games, size = 88 }: { won: number; games: number; size?: number }) {
  const r = 40
  const around = 2 * Math.PI * r
  const share = games > 0 ? won / games : 0
  return (
    <svg viewBox="0 0 100 100" width={size} height={size} role="img" aria-label={`${won} von ${games} Spielen gewonnen`} className="shrink-0">
      <circle cx="50" cy="50" r={r} fill="none" stroke="var(--color-surface)" strokeWidth="10" />
      {share > 0 && (
        <circle
          cx="50"
          cy="50"
          r={r}
          fill="none"
          stroke="var(--color-win)"
          strokeWidth="10"
          strokeLinecap="round"
          strokeDasharray={`${share * around} ${around}`}
          transform="rotate(-90 50 50)"
        />
      )}
      <text x="50" y="52" textAnchor="middle" fill="var(--color-ink)" fontSize="26" fontWeight="700" style={{ fontStretch: '88%', fontVariantNumeric: 'tabular-nums' }}>
        {games}
      </text>
      <text x="50" y="67" textAnchor="middle" fill="var(--color-ink-2)" fontSize="10" fontWeight="500">
        {games === 1 ? 'Spiel' : 'Spiele'}
      </text>
    </svg>
  )
}
