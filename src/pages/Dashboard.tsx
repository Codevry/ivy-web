import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { AlertTriangle } from 'lucide-react'
import { useSnapshot } from '@/hooks/useSnapshot'
import { useAppStore } from '@/store/appStore'
import { DateRangePicker } from '@/components/DateRangePicker'
import { Card, Stat, SectionTitle } from '@/components/ui'
import { EntityChip } from '@/components/EntityChip'
import {
  CashFlowChart,
  CategoryDonut,
  NetTrendChart,
} from '@/components/charts'
import {
  filterTransactions,
  incomeExpenseTotals,
  monthlyCashFlow,
  netWorth,
  spendByCategory,
  indexAccounts,
  indexCategories,
} from '@/lib/finance'
import { formatMoney, formatDate } from '@/lib/format'
import { presetRange, type DateRange, type PresetKey } from '@/lib/dateRanges'

export default function Dashboard() {
  const snap = useSnapshot()
  const hiddenAccountIds = useAppStore((s) => s.hiddenAccountIds)
  const hiddenSet = useMemo(() => new Set(hiddenAccountIds), [hiddenAccountIds])
  const [preset, setPreset] = useState<PresetKey>('last12m')
  const [range, setRange] = useState<DateRange>(() => presetRange('last12m'))

  const accountMap = useMemo(() => indexAccounts(snap.accounts), [snap.accounts])
  const categoryMap = useMemo(
    () => indexCategories(snap.categories),
    [snap.categories],
  )

  const filtered = useMemo(
    () =>
      filterTransactions(
        snap.transactions,
        { dateFrom: range.from, dateTo: range.to },
        accountMap,
      ),
    [snap.transactions, range, accountMap],
  )

  const nw = useMemo(
    () => netWorth(snap.accounts, snap.transactions, snap.rates, snap.base),
    [snap.accounts, snap.transactions, snap.rates, snap.base],
  )
  const ie = useMemo(
    () =>
      incomeExpenseTotals(
        filtered,
        accountMap,
        snap.rates,
        snap.base,
        snap.transfersAsIncExp,
      ),
    [filtered, accountMap, snap.rates, snap.base, snap.transfersAsIncExp],
  )
  const monthly = useMemo(
    () => monthlyCashFlow(filtered, accountMap, snap.rates, snap.base),
    [filtered, accountMap, snap.rates, snap.base],
  )
  const byCategory = useMemo(
    () => spendByCategory(filtered, categoryMap, accountMap, snap.rates, snap.base),
    [filtered, categoryMap, accountMap, snap.rates, snap.base],
  )
  const recent = useMemo(
    () =>
      [...filtered].sort((a, b) => b.dateTime - a.dateTime).slice(0, 8),
    [filtered],
  )

  const missing = [
    ...new Set([...nw.missingCurrencies, ...ie.missingCurrencies]),
  ]

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold">Dashboard</h1>
        <DateRangePicker
          preset={preset}
          range={range}
          onChange={(p, r) => {
            setPreset(p)
            setRange(r)
          }}
        />
      </div>

      {missing.length > 0 && (
        <Card className="flex items-center gap-2 border-amber-400/40 text-sm">
          <AlertTriangle size={16} className="text-amber-500" />
          Missing FX rates for {missing.join(', ')} — those amounts are excluded
          from base-currency totals.{' '}
          <Link to="/settings" className="font-medium text-[var(--color-brand)]">
            Fix in Settings
          </Link>
        </Card>
      )}

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Stat
          label={`Net worth (${snap.base})`}
          value={formatMoney(nw.total, snap.base)}
          accent="brand"
          sub="All accounts in balance"
        />
        <Stat
          label="Income"
          value={formatMoney(ie.income, snap.base)}
          accent="income"
        />
        <Stat
          label="Expense"
          value={formatMoney(ie.expense, snap.base)}
          accent="expense"
        />
        <Stat
          label="Net"
          value={formatMoney(ie.net, snap.base)}
          accent={ie.net >= 0 ? 'income' : 'expense'}
        />
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <SectionTitle>Income vs Expense</SectionTitle>
          <div className="mt-3">
            <CashFlowChart data={monthly} currency={snap.base} />
          </div>
        </Card>
        <Card>
          <SectionTitle>Spending by category</SectionTitle>
          <div className="mt-3">
            <CategoryDonut data={byCategory} currency={snap.base} />
          </div>
        </Card>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <SectionTitle>Net trend</SectionTitle>
          <div className="mt-3">
            <NetTrendChart data={monthly} currency={snap.base} />
          </div>
        </Card>
        <Card>
          <div className="flex items-center justify-between">
            <SectionTitle>Recent transactions</SectionTitle>
            <Link
              to="/transactions"
              className="text-xs font-medium text-[var(--color-brand)]"
            >
              View all
            </Link>
          </div>
          <ul className="mt-3 space-y-2">
            {recent.map((t) => {
              const acc = accountMap.get(t.accountId)
              const cat = t.categoryId ? categoryMap.get(t.categoryId) : undefined
              const sign = t.type === 'EXPENSE' ? '-' : t.type === 'INCOME' ? '+' : ''
              const color =
                t.type === 'EXPENSE'
                  ? 'text-[var(--color-expense)]'
                  : t.type === 'INCOME'
                    ? 'text-[var(--color-income)]'
                    : 'text-[var(--color-transfer)]'
              return (
                <li key={t.id} className="flex items-center justify-between gap-2 text-sm">
                  <div className="min-w-0">
                    <div className="truncate font-medium">
                      {t.title || cat?.name || t.type}
                    </div>
                    <div className="text-xs text-[var(--color-muted)]">
                      {formatDate(t.dateTime)}
                      {acc ? ` · ${acc.name}` : ''}
                    </div>
                  </div>
                  <div className={`shrink-0 tabular-nums font-medium ${color}`}>
                    {sign}
                    {formatMoney(t.amount, acc?.currency ?? snap.base)}
                  </div>
                </li>
              )
            })}
            {recent.length === 0 && (
              <li className="text-sm text-[var(--color-muted)]">
                No transactions in range.
              </li>
            )}
          </ul>
        </Card>
      </div>

      <div>
        <SectionTitle>Accounts</SectionTitle>
        <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
          {nw.perAccount
            .filter(({ account }) => !hiddenSet.has(account.id))
            .map(({ account, nativeBalance, baseValue }) => (
            <Card key={account.id} className="space-y-1">
              <div className="flex items-center gap-2">
                <EntityChip
                  name={account.name}
                  icon={account.icon}
                  color={account.color}
                />
              </div>
              <div className="text-lg font-semibold tabular-nums">
                {formatMoney(nativeBalance, account.currency)}
              </div>
              {account.currency !== snap.base && baseValue != null && (
                <div className="text-xs text-[var(--color-muted)]">
                  ≈ {formatMoney(baseValue, snap.base)}
                </div>
              )}
              {!account.includeInBalance && (
                <div className="text-xs text-[var(--color-muted)]">
                  Excluded from net worth
                </div>
              )}
            </Card>
          ))}
        </div>
      </div>
    </div>
  )
}
