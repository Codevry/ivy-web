import { useMemo, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { Save, Trash2, BarChart3, PieChart, Table2 } from 'lucide-react'
import { useSnapshot } from '@/hooks/useSnapshot'
import { DateRangePicker } from '@/components/DateRangePicker'
import { Card, Button, Input, Select, SectionTitle, cx } from '@/components/ui'
import { CategoryDonut, GroupBarChart } from '@/components/charts'
import { db } from '@/db/schema'
import {
  filterTransactions,
  groupBy,
  indexAccounts,
  indexCategories,
  type GroupMetric,
} from '@/lib/finance'
import { formatMoney, formatNumber } from '@/lib/format'
import { presetRange, type DateRange, type PresetKey } from '@/lib/dateRanges'

type Dimension = 'category' | 'account' | 'month' | 'currency'
type ChartType = 'bar' | 'donut' | 'table'

interface ReportConfig {
  dimension: Dimension
  metric: GroupMetric
  chart: ChartType
  preset: PresetKey
  range: DateRange
}

const DEFAULT: ReportConfig = {
  dimension: 'category',
  metric: 'expense',
  chart: 'bar',
  preset: 'last12m',
  range: presetRange('last12m'),
}

export default function Reports() {
  const snap = useSnapshot()
  const [cfg, setCfg] = useState<ReportConfig>(DEFAULT)
  const [name, setName] = useState('')

  const accountMap = useMemo(() => indexAccounts(snap.accounts), [snap.accounts])
  const categoryMap = useMemo(
    () => indexCategories(snap.categories),
    [snap.categories],
  )

  const data = useMemo(() => {
    const txns = filterTransactions(
      snap.transactions,
      { dateFrom: cfg.range.from, dateTo: cfg.range.to },
      accountMap,
    )
    return groupBy(txns, cfg.dimension, cfg.metric, {
      accounts: accountMap,
      categories: categoryMap,
      rates: snap.rates,
      base: snap.base,
    })
  }, [snap, cfg, accountMap, categoryMap])

  const saved = useLiveQuery(
    () => db.reports.orderBy('createdAt').reverse().toArray(),
    [],
  )

  const total = data.reduce((s, g) => s + g.total, 0)

  async function saveReport() {
    if (!name.trim()) return
    await db.reports.put({
      id: crypto.randomUUID(),
      name: name.trim(),
      config: cfg,
      createdAt: Date.now(),
    })
    setName('')
  }

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-semibold">Reports</h1>

      <Card className="space-y-3">
        <SectionTitle>Build a report</SectionTitle>
        <div className="flex flex-wrap items-center gap-3">
          <label className="flex items-center gap-2 text-sm">
            Group by
            <Select
              value={cfg.dimension}
              onChange={(e) =>
                setCfg({ ...cfg, dimension: e.target.value as Dimension })
              }
            >
              <option value="category">Category</option>
              <option value="account">Account</option>
              <option value="month">Month</option>
              <option value="currency">Currency</option>
            </Select>
          </label>
          <label className="flex items-center gap-2 text-sm">
            Metric
            <Select
              value={cfg.metric}
              onChange={(e) =>
                setCfg({ ...cfg, metric: e.target.value as GroupMetric })
              }
            >
              <option value="expense">Expense</option>
              <option value="income">Income</option>
              <option value="net">Net</option>
            </Select>
          </label>
          <DateRangePicker
            preset={cfg.preset}
            range={cfg.range}
            onChange={(preset, range) => setCfg({ ...cfg, preset, range })}
          />
          <div className="flex items-center gap-1">
            {([
              ['bar', BarChart3],
              ['donut', PieChart],
              ['table', Table2],
            ] as const).map(([type, Icon]) => (
              <Button
                key={type}
                variant={cfg.chart === type ? 'primary' : 'outline'}
                onClick={() => setCfg({ ...cfg, chart: type })}
                aria-label={type}
              >
                <Icon size={16} />
              </Button>
            ))}
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Input
            className="w-56"
            placeholder="Report name to save"
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
          <Button onClick={saveReport} disabled={!name.trim()}>
            <Save size={15} /> Save
          </Button>
        </div>
      </Card>

      <Card>
        <div className="flex items-center justify-between">
          <SectionTitle>
            {cfg.metric[0].toUpperCase() + cfg.metric.slice(1)} by {cfg.dimension}
          </SectionTitle>
          <span className="text-sm text-[var(--color-muted)]">
            Total {formatMoney(total, snap.base)} · {snap.base}
          </span>
        </div>
        <div className="mt-3">
          {data.length === 0 ? (
            <div className="py-10 text-center text-sm text-[var(--color-muted)]">
              No data for this configuration.
            </div>
          ) : cfg.chart === 'donut' ? (
            <CategoryDonut data={data} currency={snap.base} height={360} />
          ) : cfg.chart === 'bar' ? (
            <GroupBarChart data={data} currency={snap.base} height={Math.max(280, data.length * 26)} />
          ) : (
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-[var(--color-border)] text-left text-xs uppercase text-[var(--color-muted)]">
                  <th className="py-2">{cfg.dimension}</th>
                  <th className="py-2 text-right">Count</th>
                  <th className="py-2 text-right">Amount ({snap.base})</th>
                </tr>
              </thead>
              <tbody>
                {data.map((g) => (
                  <tr key={g.id} className="border-b border-[var(--color-border)]/50">
                    <td className="py-2">{g.name}</td>
                    <td className="py-2 text-right tabular-nums">
                      {formatNumber(g.count)}
                    </td>
                    <td className="py-2 text-right tabular-nums font-medium">
                      {formatMoney(g.total, snap.base)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </Card>

      {saved && saved.length > 0 && (
        <div>
          <SectionTitle>Saved reports</SectionTitle>
          <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {saved.map((r) => {
              const rc = r.config as ReportConfig
              return (
                <Card
                  key={r.id}
                  className={cx(
                    'flex items-center justify-between gap-2 transition hover:border-[var(--color-brand)]',
                  )}
                >
                  <button
                    className="min-w-0 flex-1 text-left"
                    onClick={() => setCfg({ ...rc, range: presetRange(rc.preset) })}
                  >
                    <div className="truncate font-medium">{r.name}</div>
                    <div className="text-xs text-[var(--color-muted)]">
                      {rc.metric} by {rc.dimension} · {rc.chart}
                    </div>
                  </button>
                  <button
                    onClick={() => db.reports.delete(r.id)}
                    aria-label="Delete report"
                    className="text-[var(--color-muted)] hover:text-[var(--color-expense)]"
                  >
                    <Trash2 size={16} />
                  </button>
                </Card>
              )
            })}
          </div>
        </div>
      )}
    </div>
  )
}
