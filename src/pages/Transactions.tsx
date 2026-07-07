import { useLayoutEffect, useMemo, useRef, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { useVirtualizer } from '@tanstack/react-virtual'
import { ArrowDown, ArrowUp, SlidersHorizontal } from 'lucide-react'
import { useSnapshot } from '@/hooks/useSnapshot'
import { useAppStore } from '@/store/appStore'
import { EntityChip } from '@/components/EntityChip'
import { Card, Button, Chip, cx } from '@/components/ui'
import {
  FilterDialog,
  emptyFilters,
  activeFilterCount,
  type FilterState,
} from '@/components/TransactionFilters'
import {
  filterTransactions,
  indexAccounts,
  indexCategories,
  incomeExpenseTotals,
  UNCATEGORIZED,
  type TxnFilter,
} from '@/lib/finance'
import { formatMoney, formatDate } from '@/lib/format'
import { PRESETS, type DateRange } from '@/lib/dateRanges'
import type { Transaction } from '@/types'

type SortKey = 'dateTime' | 'amount'

export default function Transactions() {
  const snap = useSnapshot()
  const hiddenAccountIds = useAppStore((s) => s.hiddenAccountIds)
  const [params] = useSearchParams()
  const accountMap = useMemo(() => indexAccounts(snap.accounts), [snap.accounts])
  const categoryMap = useMemo(
    () => indexCategories(snap.categories),
    [snap.categories],
  )

  const [filters, setFilters] = useState<FilterState>(() => ({
    ...emptyFilters,
    accountIds: params.get('account') ? [params.get('account')!] : [],
    categoryIds: params.get('category') ? [params.get('category')!] : [],
  }))
  const [dialogOpen, setDialogOpen] = useState(false)
  const [sort, setSort] = useState<{ key: SortKey; dir: 'asc' | 'desc' }>({
    key: 'dateTime',
    dir: 'desc',
  })

  const set = (patch: Partial<FilterState>) =>
    setFilters((f) => ({ ...f, ...patch }))
  const resetFilters = () => setFilters(emptyFilters)

  // Hidden accounts are not offered as filter options (they don't show in
  // views), but their transactions remain in the table and in all totals.
  const visibleAccounts = useMemo(
    () => snap.accounts.filter((a) => !hiddenAccountIds.includes(a.id)),
    [snap.accounts, hiddenAccountIds],
  )

  const currencyOptions = useMemo(
    () =>
      [...new Set(snap.accounts.map((a) => a.currency))].sort().map((c) => ({
        value: c,
        label: c,
      })),
    [snap.accounts],
  )

  const filter: TxnFilter = useMemo(
    () => ({
      dateFrom: filters.range.from,
      dateTo: filters.range.to,
      types: filters.types.length ? filters.types : undefined,
      accountIds: filters.accountIds.length ? filters.accountIds : undefined,
      categoryIds: filters.categoryIds.length ? filters.categoryIds : undefined,
      excludeCategoryIds: filters.excludeCategoryIds.length
        ? filters.excludeCategoryIds
        : undefined,
      currencies: filters.currencies.length ? filters.currencies : undefined,
      search: filters.search || undefined,
    }),
    [filters],
  )

  const rows = useMemo(() => {
    const list = filterTransactions(snap.transactions, filter, accountMap)
    const dir = sort.dir === 'asc' ? 1 : -1
    return [...list].sort((a, b) => (a[sort.key] - b[sort.key]) * dir)
  }, [snap.transactions, filter, accountMap, sort])

  const totals = useMemo(
    () =>
      incomeExpenseTotals(
        rows,
        accountMap,
        snap.rates,
        snap.base,
        snap.transfersAsIncExp,
      ),
    [rows, accountMap, snap.rates, snap.base, snap.transfersAsIncExp],
  )

  // Virtualize against the page's scroll container so the whole page scrolls
  // together with the list (rather than the table being its own scroll box).
  const [scrollEl, setScrollEl] = useState<HTMLElement | null>(null)
  const listRef = useRef<HTMLDivElement>(null)
  const [scrollMargin, setScrollMargin] = useState(0)

  useLayoutEffect(() => {
    setScrollEl(document.getElementById('scroll-root'))
  }, [])

  useLayoutEffect(() => {
    const sc = scrollEl
    const li = listRef.current
    if (!sc || !li) return
    const measure = () => {
      const m =
        li.getBoundingClientRect().top -
        sc.getBoundingClientRect().top +
        sc.scrollTop
      setScrollMargin((prev) => (Math.abs(prev - m) > 0.5 ? m : prev))
    }
    measure()
    const ro = new ResizeObserver(measure)
    ro.observe(li)
    const page = document.getElementById('txn-page')
    if (page) ro.observe(page)
    window.addEventListener('resize', measure)
    return () => {
      ro.disconnect()
      window.removeEventListener('resize', measure)
    }
  }, [scrollEl, rows.length > 0])

  const virt = useVirtualizer({
    count: rows.length,
    getScrollElement: () => scrollEl,
    estimateSize: () => 56,
    overscan: 12,
    scrollMargin,
  })

  function toggleSort(key: SortKey) {
    setSort((s) =>
      s.key === key
        ? { key, dir: s.dir === 'asc' ? 'desc' : 'asc' }
        : { key, dir: 'desc' },
    )
  }

  const catName = (id: string) =>
    id === UNCATEGORIZED
      ? 'Uncategorized'
      : (categoryMap.get(id)?.name ?? 'Category')

  const chips: { key: string; label: string; onRemove: () => void }[] = []
  if (filters.preset !== 'all') {
    const label =
      filters.preset === 'custom'
        ? rangeLabel(filters.range)
        : (PRESETS.find((p) => p.key === filters.preset)?.label ?? 'Date')
    chips.push({ key: 'date', label, onRemove: () => set({ preset: 'all', range: {} }) })
  }
  if (filters.search.trim()) {
    chips.push({
      key: 'search',
      label: `“${filters.search.trim()}”`,
      onRemove: () => set({ search: '' }),
    })
  }
  filters.types.forEach((t) =>
    chips.push({
      key: `type:${t}`,
      label: cap(t),
      onRemove: () => set({ types: filters.types.filter((x) => x !== t) }),
    }),
  )
  filters.accountIds.forEach((id) =>
    chips.push({
      key: `acc:${id}`,
      label: accountMap.get(id)?.name ?? 'Account',
      onRemove: () =>
        set({ accountIds: filters.accountIds.filter((x) => x !== id) }),
    }),
  )
  filters.categoryIds.forEach((id) =>
    chips.push({
      key: `cat:${id}`,
      label: catName(id),
      onRemove: () =>
        set({ categoryIds: filters.categoryIds.filter((x) => x !== id) }),
    }),
  )
  filters.excludeCategoryIds.forEach((id) =>
    chips.push({
      key: `xcat:${id}`,
      label: `Not ${catName(id)}`,
      onRemove: () =>
        set({
          excludeCategoryIds: filters.excludeCategoryIds.filter((x) => x !== id),
        }),
    }),
  )
  filters.currencies.forEach((c) =>
    chips.push({
      key: `cur:${c}`,
      label: c,
      onRemove: () =>
        set({ currencies: filters.currencies.filter((x) => x !== c) }),
    }),
  )

  const count = activeFilterCount(filters)

  return (
    <div id="txn-page" className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold">Transactions</h1>
        <Button variant="outline" onClick={() => setDialogOpen(true)}>
          <SlidersHorizontal size={16} />
          Filters
          {count > 0 && (
            <span className="ml-1 inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-[var(--color-brand)] px-1.5 text-xs font-medium text-white">
              {count}
            </span>
          )}
        </Button>
      </div>

      {chips.length > 0 && (
        <div className="flex flex-wrap items-center gap-2">
          {chips.map((c) => (
            <Chip key={c.key} onRemove={c.onRemove}>
              {c.label}
            </Chip>
          ))}
          <button
            type="button"
            onClick={resetFilters}
            className="text-xs text-[var(--color-muted)] underline-offset-2 hover:underline"
          >
            Clear all
          </button>
        </div>
      )}

      <div className="flex flex-wrap gap-4 text-sm text-[var(--color-muted)]">
        <span>
          <strong className="text-[var(--color-fg)]">
            {rows.length.toLocaleString()}
          </strong>{' '}
          transactions
        </span>
        <span className="text-[var(--color-income)]">
          +{formatMoney(totals.income, snap.base)}
        </span>
        <span className="text-[var(--color-expense)]">
          -{formatMoney(totals.expense, snap.base)}
        </span>
        <span>Net {formatMoney(totals.net, snap.base)}</span>
      </div>

      <Card className="p-0">
        <div className="grid grid-cols-[110px_1fr_160px_140px_120px] gap-2 border-b border-[var(--color-border)] px-4 py-2 text-xs font-semibold uppercase tracking-wide text-[var(--color-muted)]">
          <button
            className="flex items-center gap-1 text-left"
            onClick={() => toggleSort('dateTime')}
          >
            Date <SortIcon active={sort.key === 'dateTime'} dir={sort.dir} />
          </button>
          <span>Description</span>
          <span>Category</span>
          <span>Account</span>
          <button
            className="flex items-center justify-end gap-1 text-right"
            onClick={() => toggleSort('amount')}
          >
            Amount <SortIcon active={sort.key === 'amount'} dir={sort.dir} />
          </button>
        </div>
        {rows.length === 0 ? (
          <div className="p-8 text-center text-sm text-[var(--color-muted)]">
            No transactions match these filters.
          </div>
        ) : (
          <div
            ref={listRef}
            style={{ height: virt.getTotalSize(), position: 'relative', width: '100%' }}
          >
            {virt.getVirtualItems().map((vi) => {
              const t = rows[vi.index]
              return (
                <div
                  key={t.id}
                  className="absolute left-0 top-0 w-full"
                  style={{
                    height: vi.size,
                    transform: `translateY(${vi.start - virt.options.scrollMargin}px)`,
                  }}
                >
                  <Row
                    t={t}
                    accountMap={accountMap}
                    categoryMap={categoryMap}
                    base={snap.base}
                  />
                </div>
              )
            })}
          </div>
        )}
      </Card>

      <FilterDialog
        open={dialogOpen}
        onClose={() => setDialogOpen(false)}
        filters={filters}
        set={set}
        reset={resetFilters}
        accounts={visibleAccounts}
        categories={snap.categories}
        currencyOptions={currencyOptions}
      />
    </div>
  )
}

function cap(s: string): string {
  return s.charAt(0) + s.slice(1).toLowerCase()
}

function rangeLabel(range: DateRange): string {
  if (range.from && range.to) {
    return `${formatDate(range.from)} – ${formatDate(range.to)}`
  }
  if (range.from) return `From ${formatDate(range.from)}`
  if (range.to) return `Until ${formatDate(range.to)}`
  return 'Custom'
}

function SortIcon({ active, dir }: { active: boolean; dir: 'asc' | 'desc' }) {
  if (!active) return <ArrowDown size={12} className="opacity-30" />
  return dir === 'asc' ? <ArrowUp size={12} /> : <ArrowDown size={12} />
}

function Row({
  t,
  accountMap,
  categoryMap,
  base,
}: {
  t: Transaction
  accountMap: ReturnType<typeof indexAccounts>
  categoryMap: ReturnType<typeof indexCategories>
  base: string
}) {
  const acc = accountMap.get(t.accountId)
  const toAcc = t.toAccountId ? accountMap.get(t.toAccountId) : undefined
  const cat = t.categoryId ? categoryMap.get(t.categoryId) : undefined
  const sign = t.type === 'EXPENSE' ? '-' : t.type === 'INCOME' ? '+' : ''
  const color =
    t.type === 'EXPENSE'
      ? 'text-[var(--color-expense)]'
      : t.type === 'INCOME'
        ? 'text-[var(--color-income)]'
        : 'text-[var(--color-transfer)]'
  return (
    <div className="grid h-14 grid-cols-[110px_1fr_160px_140px_120px] items-center gap-2 border-b border-[var(--color-border)] px-4 text-sm">
      <div className="text-xs text-[var(--color-muted)]">
        {formatDate(t.dateTime)}
      </div>
      <div className="min-w-0">
        <div className="truncate font-medium">
          {t.title || cat?.name || t.type}
        </div>
        {t.description && (
          <div className="truncate text-xs text-[var(--color-muted)]">
            {t.description}
          </div>
        )}
      </div>
      <div className="truncate">
        {t.type === 'TRANSFER' ? (
          <span className="text-xs text-[var(--color-transfer)]">Transfer</span>
        ) : (
          <EntityChip
            name={cat?.name ?? 'Uncategorized'}
            icon={cat?.icon}
            color={cat?.color}
          />
        )}
      </div>
      <div className="truncate text-xs text-[var(--color-muted)]">
        {t.type === 'TRANSFER' && toAcc
          ? `${acc?.name} → ${toAcc.name}`
          : acc?.name}
      </div>
      <div className={cx('text-right font-medium tabular-nums', color)}>
        {sign}
        {formatMoney(t.amount, acc?.currency ?? base)}
      </div>
    </div>
  )
}
