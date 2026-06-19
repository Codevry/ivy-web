import { useMemo, useRef, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { useVirtualizer } from '@tanstack/react-virtual'
import { ArrowDown, ArrowUp, Search } from 'lucide-react'
import { useSnapshot } from '@/hooks/useSnapshot'
import { DateRangePicker } from '@/components/DateRangePicker'
import { MultiSelect } from '@/components/MultiSelect'
import { EntityChip } from '@/components/EntityChip'
import { Card, Input, Button, cx } from '@/components/ui'
import {
  filterTransactions,
  indexAccounts,
  indexCategories,
  incomeExpenseTotals,
  UNCATEGORIZED,
  type TxnFilter,
} from '@/lib/finance'
import { formatMoney, formatDate } from '@/lib/format'
import type { DateRange, PresetKey } from '@/lib/dateRanges'
import type { Transaction, TransactionType } from '@/types'

const TYPES: TransactionType[] = ['INCOME', 'EXPENSE', 'TRANSFER']

type SortKey = 'dateTime' | 'amount'

export default function Transactions() {
  const snap = useSnapshot()
  const [params] = useSearchParams()
  const accountMap = useMemo(() => indexAccounts(snap.accounts), [snap.accounts])
  const categoryMap = useMemo(
    () => indexCategories(snap.categories),
    [snap.categories],
  )

  const [preset, setPreset] = useState<PresetKey>('all')
  const [range, setRange] = useState<DateRange>({})
  const [types, setTypes] = useState<TransactionType[]>([])
  const [accountIds, setAccountIds] = useState<string[]>(
    params.get('account') ? [params.get('account')!] : [],
  )
  const [categoryIds, setCategoryIds] = useState<string[]>(
    params.get('category') ? [params.get('category')!] : [],
  )
  const [currencies, setCurrencies] = useState<string[]>([])
  const [search, setSearch] = useState('')
  const [amountMin, setAmountMin] = useState('')
  const [amountMax, setAmountMax] = useState('')
  const [sort, setSort] = useState<{ key: SortKey; dir: 'asc' | 'desc' }>({
    key: 'dateTime',
    dir: 'desc',
  })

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
      dateFrom: range.from,
      dateTo: range.to,
      types: types.length ? types : undefined,
      accountIds: accountIds.length ? accountIds : undefined,
      categoryIds: categoryIds.length ? categoryIds : undefined,
      currencies: currencies.length ? currencies : undefined,
      search: search || undefined,
      amountMin: amountMin ? Number(amountMin) : undefined,
      amountMax: amountMax ? Number(amountMax) : undefined,
    }),
    [range, types, accountIds, categoryIds, currencies, search, amountMin, amountMax],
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

  const parentRef = useRef<HTMLDivElement>(null)
  const virt = useVirtualizer({
    count: rows.length,
    getScrollElement: () => parentRef.current,
    estimateSize: () => 56,
    overscan: 12,
  })

  function toggleSort(key: SortKey) {
    setSort((s) =>
      s.key === key ? { key, dir: s.dir === 'asc' ? 'desc' : 'asc' } : { key, dir: 'desc' },
    )
  }

  function resetFilters() {
    setPreset('all')
    setRange({})
    setTypes([])
    setAccountIds([])
    setCategoryIds([])
    setCurrencies([])
    setSearch('')
    setAmountMin('')
    setAmountMax('')
  }

  return (
    <div className="flex h-full flex-col space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold">Transactions</h1>
        <DateRangePicker
          preset={preset}
          range={range}
          onChange={(p, r) => {
            setPreset(p)
            setRange(r)
          }}
        />
      </div>

      <Card className="space-y-3">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search
              size={15}
              className="absolute left-2.5 top-2.5 text-[var(--color-muted)]"
            />
            <Input
              className="w-56 pl-8"
              placeholder="Search title / description"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <MultiSelect
            label="Type"
            options={TYPES.map((t) => ({ value: t, label: t }))}
            selected={types}
            onChange={(v) => setTypes(v as TransactionType[])}
          />
          <MultiSelect
            label="Account"
            options={snap.accounts.map((a) => ({ value: a.id, label: a.name }))}
            selected={accountIds}
            onChange={setAccountIds}
          />
          <MultiSelect
            label="Category"
            options={[
              ...snap.categories.map((c) => ({ value: c.id, label: c.name })),
              { value: UNCATEGORIZED, label: 'Uncategorized' },
            ]}
            selected={categoryIds}
            onChange={setCategoryIds}
          />
          {currencyOptions.length > 1 && (
            <MultiSelect
              label="Currency"
              options={currencyOptions}
              selected={currencies}
              onChange={setCurrencies}
            />
          )}
          <Input
            type="number"
            className="w-24"
            placeholder="Min"
            value={amountMin}
            onChange={(e) => setAmountMin(e.target.value)}
          />
          <Input
            type="number"
            className="w-24"
            placeholder="Max"
            value={amountMax}
            onChange={(e) => setAmountMax(e.target.value)}
          />
          <Button variant="ghost" onClick={resetFilters}>
            Reset
          </Button>
        </div>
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
      </Card>

      <Card className="flex min-h-0 flex-1 flex-col p-0">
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
        <div ref={parentRef} className="min-h-0 flex-1 overflow-auto">
          <div
            style={{ height: virt.getTotalSize(), position: 'relative', width: '100%' }}
          >
            {virt.getVirtualItems().map((vi) => {
              const t = rows[vi.index]
              return (
                <div
                  key={t.id}
                  className="absolute left-0 top-0 w-full"
                  style={{ height: vi.size, transform: `translateY(${vi.start}px)` }}
                >
                  <Row t={t} accountMap={accountMap} categoryMap={categoryMap} base={snap.base} />
                </div>
              )
            })}
            {rows.length === 0 && (
              <div className="p-8 text-center text-sm text-[var(--color-muted)]">
                No transactions match these filters.
              </div>
            )}
          </div>
        </div>
      </Card>
    </div>
  )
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
