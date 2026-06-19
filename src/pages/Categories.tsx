import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useSnapshot } from '@/hooks/useSnapshot'
import { DateRangePicker } from '@/components/DateRangePicker'
import { Card, SectionTitle } from '@/components/ui'
import { EntityChip } from '@/components/EntityChip'
import { CategoryDonut } from '@/components/charts'
import { androidColorToHex } from '@/lib/color'
import {
  filterTransactions,
  spendByCategory,
  indexAccounts,
  indexCategories,
} from '@/lib/finance'
import { formatMoney, formatNumber } from '@/lib/format'
import { presetRange, type DateRange, type PresetKey } from '@/lib/dateRanges'

export default function Categories() {
  const snap = useSnapshot()
  const navigate = useNavigate()
  const [preset, setPreset] = useState<PresetKey>('last12m')
  const [range, setRange] = useState<DateRange>(() => presetRange('last12m'))

  const accountMap = useMemo(() => indexAccounts(snap.accounts), [snap.accounts])
  const categoryMap = useMemo(
    () => indexCategories(snap.categories),
    [snap.categories],
  )

  const groups = useMemo(() => {
    const filtered = filterTransactions(
      snap.transactions,
      { dateFrom: range.from, dateTo: range.to },
      accountMap,
    )
    return spendByCategory(filtered, categoryMap, accountMap, snap.rates, snap.base)
  }, [snap.transactions, range, accountMap, categoryMap, snap.rates, snap.base])

  const max = groups[0]?.total ?? 0
  const total = groups.reduce((s, g) => s + g.total, 0)

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold">Categories</h1>
        <DateRangePicker
          preset={preset}
          range={range}
          onChange={(p, r) => {
            setPreset(p)
            setRange(r)
          }}
        />
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <Card>
          <SectionTitle>Spending split</SectionTitle>
          <div className="mt-3">
            <CategoryDonut data={groups} currency={snap.base} />
          </div>
          <div className="mt-2 text-center text-sm text-[var(--color-muted)]">
            Total {formatMoney(total, snap.base)}
          </div>
        </Card>

        <Card className="lg:col-span-2">
          <SectionTitle>By category</SectionTitle>
          <div className="mt-3 space-y-1">
            {groups.map((g) => {
              const cat = g.id !== '__uncategorized__' ? categoryMap.get(g.id) : undefined
              const pct = max > 0 ? (g.total / max) * 100 : 0
              const share = total > 0 ? (g.total / total) * 100 : 0
              return (
                <button
                  key={g.id}
                  onClick={() =>
                    navigate(`/transactions?category=${encodeURIComponent(g.id)}`)
                  }
                  className="w-full rounded-lg px-2 py-2 text-left hover:bg-[var(--color-surface-2)]"
                >
                  <div className="flex items-center justify-between gap-2 text-sm">
                    <EntityChip
                      name={cat?.name ?? 'Uncategorized'}
                      icon={cat?.icon}
                      color={cat?.color}
                    />
                    <div className="flex items-center gap-3">
                      <span className="text-xs text-[var(--color-muted)]">
                        {formatNumber(g.count)} txns · {share.toFixed(1)}%
                      </span>
                      <span className="tabular-nums font-medium">
                        {formatMoney(g.total, snap.base)}
                      </span>
                    </div>
                  </div>
                  <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-[var(--color-surface-2)]">
                    <div
                      className="h-full rounded-full"
                      style={{
                        width: `${pct}%`,
                        backgroundColor: cat
                          ? androidColorToHex(cat.color)
                          : 'var(--color-muted)',
                      }}
                    />
                  </div>
                </button>
              )
            })}
            {groups.length === 0 && (
              <div className="py-8 text-center text-sm text-[var(--color-muted)]">
                No spending in this range.
              </div>
            )}
          </div>
        </Card>
      </div>
    </div>
  )
}
