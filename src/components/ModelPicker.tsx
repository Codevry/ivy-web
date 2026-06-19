import { useEffect, useMemo, useRef, useState } from 'react'
import { ChevronDown, Search, Check } from 'lucide-react'
import { fetchModels, priceLabel, type ModelInfo } from '@/ai/models'
import { Spinner, cx } from '@/components/ui'

export function ModelPicker({
  value,
  onChange,
}: {
  value: string
  onChange: (id: string) => void
}) {
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [models, setModels] = useState<ModelInfo[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [active, setActive] = useState(0)

  const rootRef = useRef<HTMLDivElement>(null)
  const searchRef = useRef<HTMLInputElement>(null)
  const listRef = useRef<HTMLDivElement>(null)

  // Lazy-load the catalog the first time the picker opens.
  useEffect(() => {
    if (!open || models.length || loading) return
    setLoading(true)
    setError(null)
    fetchModels()
      .then((m) => setModels(m))
      .catch((e) => setError(e instanceof Error ? e.message : 'Failed to load'))
      .finally(() => setLoading(false))
  }, [open, models.length, loading])

  // Focus the search box on open.
  useEffect(() => {
    if (open) searchRef.current?.focus()
  }, [open])

  // Close on outside click.
  useEffect(() => {
    if (!open) return
    function onDown(e: MouseEvent) {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        setOpen(false)
      }
    }
    document.addEventListener('mousedown', onDown)
    return () => document.removeEventListener('mousedown', onDown)
  }, [open])

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    const base = q
      ? models.filter(
          (m) =>
            m.id.toLowerCase().includes(q) || m.name.toLowerCase().includes(q),
        )
      : models
    return base.slice(0, 100)
  }, [models, query])

  // Allow committing a custom model id that isn't in the catalog.
  const exact = query.trim()
  const showCustom =
    exact.length > 0 &&
    !models.some((m) => m.id.toLowerCase() === exact.toLowerCase())

  const rows = useMemo(
    () => (showCustom ? [{ custom: true as const }, ...filtered] : filtered),
    [showCustom, filtered],
  )

  useEffect(() => {
    setActive(0)
  }, [query])

  function commit(id: string) {
    onChange(id)
    setOpen(false)
    setQuery('')
  }

  function selectRow(i: number) {
    const row = rows[i]
    if (!row) return
    if ('custom' in row) commit(exact)
    else commit(row.id)
  }

  function onKeyDown(e: React.KeyboardEvent) {
    if (e.key === 'ArrowDown') {
      e.preventDefault()
      setActive((a) => Math.min(a + 1, rows.length - 1))
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      setActive((a) => Math.max(a - 1, 0))
    } else if (e.key === 'Enter') {
      e.preventDefault()
      selectRow(active)
    } else if (e.key === 'Escape') {
      e.preventDefault()
      setOpen(false)
    }
  }

  // Keep the active row in view.
  useEffect(() => {
    const el = listRef.current?.querySelector<HTMLElement>(
      `[data-idx="${active}"]`,
    )
    el?.scrollIntoView({ block: 'nearest' })
  }, [active])

  const selected = models.find((m) => m.id === value)

  return (
    <div ref={rootRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="flex w-full items-center justify-between gap-2 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2 text-left text-sm outline-none focus:border-[var(--color-brand)]"
      >
        <span className="min-w-0 flex-1 truncate">
          {selected ? selected.name : value || 'Select a model'}
        </span>
        {selected && (
          <span className="shrink-0 text-xs text-[var(--color-muted)]">
            {priceLabel(selected)}
          </span>
        )}
        <ChevronDown size={15} className="shrink-0 text-[var(--color-muted)]" />
      </button>

      {open && (
        <div className="absolute z-50 mt-1 w-full overflow-hidden rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] shadow-xl">
          <div className="flex items-center gap-2 border-b border-[var(--color-border)] px-3 py-2">
            <Search size={15} className="shrink-0 text-[var(--color-muted)]" />
            <input
              ref={searchRef}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={onKeyDown}
              placeholder="Search models or paste an id…"
              className="w-full bg-transparent text-sm outline-none"
            />
          </div>

          <div ref={listRef} className="max-h-72 overflow-y-auto py-1">
            {loading && (
              <div className="flex items-center justify-center gap-2 px-3 py-6 text-sm text-[var(--color-muted)]">
                <Spinner className="h-4 w-4" /> Loading models…
              </div>
            )}
            {error && (
              <div className="px-3 py-6 text-center text-sm text-[var(--color-expense)]">
                {error}
              </div>
            )}
            {!loading &&
              !error &&
              rows.map((row, i) => {
                const isActive = i === active
                if ('custom' in row) {
                  return (
                    <button
                      key="__custom"
                      type="button"
                      data-idx={i}
                      onMouseEnter={() => setActive(i)}
                      onClick={() => selectRow(i)}
                      className={cx(
                        'flex w-full items-center gap-2 px-3 py-2 text-left text-sm',
                        isActive && 'bg-[var(--color-surface-2)]',
                      )}
                    >
                      Use “
                      <span className="font-medium">{exact}</span>”
                    </button>
                  )
                }
                const isSel = row.id === value
                return (
                  <button
                    key={row.id}
                    type="button"
                    data-idx={i}
                    onMouseEnter={() => setActive(i)}
                    onClick={() => selectRow(i)}
                    className={cx(
                      'flex w-full items-center gap-2 px-3 py-2 text-left',
                      isActive && 'bg-[var(--color-surface-2)]',
                    )}
                  >
                    <span className="flex-shrink-0">
                      {isSel ? (
                        <Check size={14} className="text-[var(--color-brand)]" />
                      ) : (
                        <span className="inline-block w-[14px]" />
                      )}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm">{row.name}</span>
                      <span className="block truncate text-xs text-[var(--color-muted)]">
                        {row.id}
                      </span>
                    </span>
                    <span className="shrink-0 whitespace-nowrap text-xs text-[var(--color-muted)]">
                      {priceLabel(row)}
                    </span>
                  </button>
                )
              })}
            {!loading && !error && rows.length === 0 && (
              <div className="px-3 py-6 text-center text-sm text-[var(--color-muted)]">
                No models match “{query}”.
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
