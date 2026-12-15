interface SwitchProps {
  checked: boolean
  onChange(checked: boolean): void
  label: string
}

export function Switch({ checked, onChange, label }: SwitchProps) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
      // 44 px Tippfläche um den 52 × 32 grossen Schalter
      className="-my-1.5 flex h-11 shrink-0 items-center"
    >
      <span
        className={[
          'relative h-8 w-13 rounded-full transition-colors duration-150 ease-out',
          checked ? 'bg-ink' : 'bg-line',
        ].join(' ')}
      >
        <span
          className={[
            'absolute left-0.5 top-0.5 size-7 rounded-full bg-paper transition-transform duration-150 ease-out',
            checked ? 'translate-x-5' : '',
          ].join(' ')}
        />
      </span>
    </button>
  )
}
