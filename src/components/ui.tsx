import type {
  ButtonHTMLAttributes,
  HTMLAttributes,
  InputHTMLAttributes,
  ReactNode,
  SelectHTMLAttributes,
} from 'react'

function cx(...parts: (string | false | null | undefined)[]): string {
  return parts.filter(Boolean).join(' ')
}

export function Card({
  className,
  children,
  ...rest
}: HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cx(
        'rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-4',
        className,
      )}
      {...rest}
    >
      {children}
    </div>
  )
}

export function Stat({
  label,
  value,
  sub,
  accent,
}: {
  label: string
  value: ReactNode
  sub?: ReactNode
  accent?: 'income' | 'expense' | 'transfer' | 'brand'
}) {
  const color =
    accent === 'income'
      ? 'text-[var(--color-income)]'
      : accent === 'expense'
        ? 'text-[var(--color-expense)]'
        : accent === 'transfer'
          ? 'text-[var(--color-transfer)]'
          : accent === 'brand'
            ? 'text-[var(--color-brand)]'
            : 'text-[var(--color-fg)]'
  return (
    <Card>
      <div className="text-xs font-medium uppercase tracking-wide text-[var(--color-muted)]">
        {label}
      </div>
      <div className={cx('mt-1 text-2xl font-semibold tabular-nums', color)}>
        {value}
      </div>
      {sub != null && (
        <div className="mt-1 text-xs text-[var(--color-muted)]">{sub}</div>
      )}
    </Card>
  )
}

type BtnVariant = 'primary' | 'ghost' | 'outline' | 'danger'

export function Button({
  variant = 'outline',
  className,
  children,
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: BtnVariant }) {
  const base =
    'inline-flex items-center justify-center gap-2 rounded-lg px-3 py-2 text-sm font-medium transition disabled:opacity-50 disabled:cursor-not-allowed'
  const variants: Record<BtnVariant, string> = {
    primary:
      'bg-[var(--color-brand)] text-white hover:opacity-90',
    ghost: 'hover:bg-[var(--color-surface-2)] text-[var(--color-fg)]',
    outline:
      'border border-[var(--color-border)] bg-[var(--color-surface)] hover:bg-[var(--color-surface-2)]',
    danger:
      'border border-[var(--color-expense)] text-[var(--color-expense)] hover:bg-[var(--color-expense)]/10',
  }
  return (
    <button className={cx(base, variants[variant], className)} {...rest}>
      {children}
    </button>
  )
}

export function Input({
  className,
  ...rest
}: InputHTMLAttributes<HTMLInputElement>) {
  return (
    <input
      className={cx(
        'w-full rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2 text-sm outline-none focus:border-[var(--color-brand)]',
        className,
      )}
      {...rest}
    />
  )
}

export function Select({
  className,
  children,
  ...rest
}: SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <select
      className={cx(
        'rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2 text-sm outline-none focus:border-[var(--color-brand)]',
        className,
      )}
      {...rest}
    >
      {children}
    </select>
  )
}

export function Badge({
  children,
  color,
  className,
}: {
  children: ReactNode
  color?: string
  className?: string
}) {
  return (
    <span
      className={cx(
        'inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium',
        className,
      )}
      style={
        color
          ? { backgroundColor: `${color}22`, color }
          : undefined
      }
    >
      {children}
    </span>
  )
}

export function Spinner({ className }: { className?: string }) {
  return (
    <div
      className={cx(
        'h-5 w-5 animate-spin rounded-full border-2 border-[var(--color-border)] border-t-[var(--color-brand)]',
        className,
      )}
    />
  )
}

export function SectionTitle({ children }: { children: ReactNode }) {
  return (
    <h2 className="text-sm font-semibold text-[var(--color-muted)]">
      {children}
    </h2>
  )
}

export function EmptyState({
  title,
  children,
}: {
  title: string
  children?: ReactNode
}) {
  return (
    <div className="flex flex-col items-center justify-center gap-3 rounded-xl border border-dashed border-[var(--color-border)] p-12 text-center">
      <div className="text-lg font-semibold">{title}</div>
      <div className="max-w-md text-sm text-[var(--color-muted)]">
        {children}
      </div>
    </div>
  )
}

export { cx }
