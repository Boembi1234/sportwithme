import type { ButtonHTMLAttributes, ReactNode, Ref } from 'react'

type Variant = 'primary' | 'secondary' | 'selected' | 'quiet' | 'gold'

const STYLE: Record<Variant, string> = {
  primary: 'bg-accent text-paper active:bg-accent-pressed',
  secondary: 'bg-surface text-ink active:bg-line',
  // Gewählter Zustand neben dem Hauptknopf: Rahmen statt zweiter dunkler Fläche
  selected: 'bg-paper text-ink inset-ring-2 inset-ring-ink',
  quiet: 'text-ink active:bg-surface',
  // Hauptknopf auf dunklen Flächen
  gold: 'bg-gold text-ink active:opacity-80',
}

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant
  icon?: ReactNode
  ref?: Ref<HTMLButtonElement>
}

export function Button({ variant = 'secondary', icon, disabled, className = '', children, ...props }: ButtonProps) {
  return (
    <button
      type="button"
      disabled={disabled}
      className={[
        't-body-strong flex h-13 w-full items-center justify-center gap-2 rounded-full px-5 transition-colors duration-100 ease-out',
        disabled ? 'cursor-default bg-surface text-ink-3' : STYLE[variant],
        className,
      ].join(' ')}
      {...props}
    >
      {icon}
      {children}
    </button>
  )
}
