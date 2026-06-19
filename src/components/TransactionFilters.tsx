import { useMemo, useState } from 'react'
import { Check, Search } from 'lucide-react'
import { Modal, Button, Input, cx } from '@/components/ui'
import { DateRangePicker } from '@/components/DateRangePicker'
import type { Option } from '@/components/MultiSelect'
import { UNCATEGORIZED } from '@/lib/finance'
import type { DateRange, PresetKey } from '@/lib/dateRanges'
import type { Account, Category, TransactionType } from '@/types'

const TYPES: TransactionType[] = ['INCOME', 'EXPENSE', 'TRANSFER']

export interface FilterState {
  preset: PresetKey
  range: DateRange
  types: TransactionType[]
  accountIds: string[]
  categoryIds: string[]
  excludeCategoryIds: string[]
  currencies: string[]
  search: string
}

export const emptyFilters: FilterState = {
  preset: 'all',
  range: {},
  types: [],
  accountIds: [],
  categoryIds: [],
  excludeCategoryIds: [],
  currencies: [],
  search: '',
}

/** Number of distinct active filter facets (used for the badge). */
export function activeFilterCount(f: FilterState): number {
  let n = 0
  if (f.preset !== 'all') n++
  if (f.search.trim()) n++
  n += f.types.length
  n += f.accountIds.length
  n += f.categoryIds.length
  n += f.excludeCategoryIds.length
  n += f.currencies.length
  return n
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="space-y-1.5">
      <div className="text-xs font-semibold uppercase tracking-wide text-[var(--color-muted)]">
        {label}
      </div>
      {children}
    </div>
  )
}

function toggle(list: string[], value: string): string[] {
  return list.includes(value)
    ? list.filter((v) => v !== value)
    : [...list, value]
}

function CheckList({
  options,
  selected,
  onChange,
  disabledValues,
}: {
  options: Option[]
  selected: string[]
  onChange: (v: string[]) => void
  disabledValues?: Set<string>
}) {
  const [q, setQ] = useState('')
  const searchable = options.length > 8
  const filtered = useMemo(() => {
    const needle = q.trim().toLowerCase()
    return needle
      ? options.filter((o) => o.label.toLowerCase().includes(needle))
      : options
  }, [options, q])

  return (
    <div className="rounded-lg border border-[var(--color-border)]">
      {searchable && (
        <div className="flex items-center gap-2 border-b border-[var(--color-border)] px-2.5 py-1.5">
          <Search size={13} className="shrink-0 text-[var(--color-muted)]" />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search…"
            className="w-full bg-transparent text-sm outline-none"
          />
        </div>
      )}
      <div className="max-h-44 overflow-y-auto p-1">
        {filtered.map((o) => {
          const on = selected.includes(o.value)
          const disabled = disabledValues?.has(o.value) && !on
          return (
            <button
              key={o.value}
              type="button"
              disabled={disabled}
              onClick={() => onChange(toggle(selected, o.value))}
              className={cx(
                'flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-sm',
                disabled
                  ? 'cursor-not-allowed opacity-40'
                  : 'hover:bg-[var(--color-surface-2)]',
              )}
            >
              <span
                className={cx(
                  'flex h-4 w-4 shrink-0 items-center justify-center rounded border',
                  on
                    ? 'border-[var(--color-brand)] bg-[var(--color-brand)] text-white'
                    : 'border-[var(--color-border)]',
                )}
              >
                {on && <Check size={12} />}
              </span>
              <span className="truncate">{o.label}</span>
            </button>
          )
        })}
        {filtered.length === 0 && (
          <div className="px-2 py-3 text-center text-xs text-[var(--color-muted)]">
            No matches
          </div>
        )}
      </div>
    </div>
  )
}

export function FilterDialog({
  open,
  onClose,
  filters,
  set,
  reset,
  accounts,
  categories,
  currencyOptions,
}: {
  open: boolean
  onClose: () => void
  filters: FilterState
  set: (patch: Partial<FilterState>) => void
  reset: () => void
  accounts: Account[]
  categories: Category[]
  currencyOptions: Option[]
}) {
  const categoryOptions: Option[] = useMemo(
    () => [
      ...categories.map((c) => ({ value: c.id, label: c.name })),
      { value: UNCATEGORIZED, label: 'Uncategorized' },
    ],
    [categories],
  )
  const accountOptions: Option[] = useMemo(
    () => accounts.map((a) => ({ value: a.id, label: a.name })),
    [accounts],
  )

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Filter transactions"
      footer={
        <>
          <Button variant="ghost" onClick={reset}>
            Reset all
          </Button>
          <Button variant="primary" onClick={onClose}>
            Done
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <Field label="Search">
          <Input
            placeholder="Title or description"
            value={filters.search}
            onChange={(e) => set({ search: e.target.value })}
          />
        </Field>

        <Field label="Date">
          <DateRangePicker
            preset={filters.preset}
            range={filters.range}
            onChange={(preset, range) => set({ preset, range })}
          />
        </Field>

        <Field label="Type">
          <div className="flex flex-wrap gap-2">
            {TYPES.map((t) => {
              const on = filters.types.includes(t)
              return (
                <button
                  key={t}
                  type="button"
                  onClick={() =>
                    set({ types: toggle(filters.types, t) as TransactionType[] })
                  }
                  className={cx(
                    'rounded-lg border px-3 py-1.5 text-sm capitalize',
                    on
                      ? 'border-[var(--color-brand)] bg-[var(--color-brand)] text-white'
                      : 'border-[var(--color-border)] hover:bg-[var(--color-surface-2)]',
                  )}
                >
                  {t.toLowerCase()}
                </button>
              )
            })}
          </div>
        </Field>

        <Field label="Account">
          <CheckList
            options={accountOptions}
            selected={filters.accountIds}
            onChange={(v) => set({ accountIds: v })}
          />
        </Field>

        <Field label="Include categories">
          <CheckList
            options={categoryOptions}
            selected={filters.categoryIds}
            onChange={(v) => set({ categoryIds: v })}
            disabledValues={new Set(filters.excludeCategoryIds)}
          />
        </Field>

        <Field label="Exclude categories">
          <CheckList
            options={categoryOptions}
            selected={filters.excludeCategoryIds}
            onChange={(v) => set({ excludeCategoryIds: v })}
            disabledValues={new Set(filters.categoryIds)}
          />
        </Field>

        {currencyOptions.length > 1 && (
          <Field label="Currency">
            <CheckList
              options={currencyOptions}
              selected={filters.currencies}
              onChange={(v) => set({ currencies: v })}
            />
          </Field>
        )}
      </div>
    </Modal>
  )
}
