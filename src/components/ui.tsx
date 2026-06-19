import { useEffect } from 'react'
import type {
  ButtonHTMLAttributes,
  HTMLAttributes,
  InputHTMLAttributes,
  ReactNode,
  SelectHTMLAttributes,
} from 'react'
import { X } from 'lucide-react'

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

export function Chip({
  children,
  onRemove,
}: {
  children: ReactNode
  onRemove?: () => void
}) {
  return (
    <span className="inline-flex items-center gap-1 rounded-full border border-[var(--color-border)] bg-[var(--color-surface-2)] py-1 pl-2.5 pr-1.5 text-xs">
      <span className="truncate">{children}</span>
      {onRemove && (
        <button
          type="button"
          onClick={onRemove}
          className="rounded-full p-0.5 text-[var(--color-muted)] hover:bg-[var(--color-border)] hover:text-[var(--color-fg)]"
          aria-label="Remove filter"
        >
          <X size={12} />
        </button>
      )}
    </span>
  )
}

export function Modal({
  open,
  onClose,
  title,
  children,
  footer,
}: {
  open: boolean
  onClose: () => void
  title: ReactNode
  children: ReactNode
  footer?: ReactNode
}) {
  useEffect(() => {
    if (!open) return
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape') onClose()
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [open, onClose])

  if (!open) return null
  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto p-4 sm:items-center">
      <div className="absolute inset-0 bg-black/30" onClick={onClose} />
      <div className="relative z-10 my-auto flex max-h-[85vh] w-full max-w-lg flex-col rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] shadow-xl">
        <header className="flex items-center justify-between border-b border-[var(--color-border)] px-4 py-3">
          <h2 className="font-semibold">{title}</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="text-[var(--color-muted)] hover:text-[var(--color-fg)]"
          >
            <X size={18} />
          </button>
        </header>
        <div className="min-h-0 flex-1 overflow-y-auto px-4 py-4">{children}</div>
        {footer && (
          <footer className="flex items-center justify-end gap-2 border-t border-[var(--color-border)] px-4 py-3">
            {footer}
          </footer>
        )}
      </div>
    </div>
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
