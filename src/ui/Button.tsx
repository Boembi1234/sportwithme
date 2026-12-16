import type { ButtonHTMLAttributes, ReactNode, Ref } from 'react'

type Variant = 'primary' | 'secondary' | 'selected' | 'quiet'

const STYLE: Record<Variant, string> = {
  primary: 'bg-accent text-paper active:bg-accent-pressed',
  secondary: 'bg-surface text-ink active:bg-line',
  selected: 'bg-ink text-paper',
  quiet: 'text-ink active:bg-surface',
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
        't-body-strong flex h-13 w-full items-center justify-center gap-2 rounded-md px-4 transition-colors duration-100 ease-out',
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
