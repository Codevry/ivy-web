import {
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  LineChart,
  Line,
} from 'recharts'
import { androidColorToHex } from '@/lib/color'
import { formatMoney, formatMoneyCompact, monthLabel } from '@/lib/format'
import type { GroupTotal, MonthlyPoint } from '@/lib/finance'

const FALLBACK_COLORS = [
  '#aa3bff', '#2563eb', '#16a34a', '#dc2626', '#f59e0b', '#0891b2',
  '#db2777', '#65a30d', '#7c3aed', '#ea580c', '#0d9488', '#4f46e5',
]

function colorFor(g: GroupTotal, i: number): string {
  return g.color != null ? androidColorToHex(g.color) : FALLBACK_COLORS[i % FALLBACK_COLORS.length]
}

const axisStyle = { fontSize: 11, fill: 'var(--color-muted)' }

export function CategoryDonut({
  data,
  currency,
  height = 280,
}: {
  data: GroupTotal[]
  currency: string
  height?: number
}) {
  const top = data.slice(0, 10)
  return (
    <ResponsiveContainer width="100%" height={height}>
      <PieChart>
        <Pie
          data={top}
          dataKey="total"
          nameKey="name"
          innerRadius="55%"
          outerRadius="85%"
          paddingAngle={1}
        >
          {top.map((g, i) => (
            <Cell key={g.id} fill={colorFor(g, i)} />
          ))}
        </Pie>
        <Tooltip
          formatter={(value) => formatMoney(Number(value), currency)}
          contentStyle={tooltipStyle}
        />
      </PieChart>
    </ResponsiveContainer>
  )
}

export function CashFlowChart({
  data,
  currency,
  height = 300,
}: {
  data: MonthlyPoint[]
  currency: string
  height?: number
}) {
  const rows = data.map((d) => ({ ...d, label: monthLabel(d.month) }))
  return (
    <ResponsiveContainer width="100%" height={height}>
      <BarChart data={rows} margin={{ top: 8, right: 8, bottom: 0, left: 8 }}>
        <CartesianGrid strokeDasharray="3 3" stroke="var(--color-border)" />
        <XAxis dataKey="label" tick={axisStyle} interval="preserveStartEnd" />
        <YAxis
          tick={axisStyle}
          tickFormatter={(v) => formatMoneyCompact(v, currency)}
          width={64}
        />
        <Tooltip
          formatter={(value) => formatMoney(Number(value), currency)}
          contentStyle={tooltipStyle}
        />
        <Legend wrapperStyle={{ fontSize: 12 }} />
        <Bar dataKey="income" name="Income" fill="var(--color-income)" radius={[3, 3, 0, 0]} />
        <Bar dataKey="expense" name="Expense" fill="var(--color-expense)" radius={[3, 3, 0, 0]} />
      </BarChart>
    </ResponsiveContainer>
  )
}

export function NetTrendChart({
  data,
  currency,
  height = 260,
}: {
  data: MonthlyPoint[]
  currency: string
  height?: number
}) {
  const rows = data.map((d) => ({ ...d, label: monthLabel(d.month) }))
  return (
    <ResponsiveContainer width="100%" height={height}>
      <LineChart data={rows} margin={{ top: 8, right: 8, bottom: 0, left: 8 }}>
        <CartesianGrid strokeDasharray="3 3" stroke="var(--color-border)" />
        <XAxis dataKey="label" tick={axisStyle} interval="preserveStartEnd" />
        <YAxis
          tick={axisStyle}
          tickFormatter={(v) => formatMoneyCompact(v, currency)}
          width={64}
        />
        <Tooltip
          formatter={(value) => formatMoney(Number(value), currency)}
          contentStyle={tooltipStyle}
        />
        <Line
          type="monotone"
          dataKey="net"
          name="Net"
          stroke="var(--color-brand)"
          strokeWidth={2}
          dot={false}
        />
      </LineChart>
    </ResponsiveContainer>
  )
}

export function GroupBarChart({
  data,
  currency,
  height = 320,
}: {
  data: GroupTotal[]
  currency: string
  height?: number
}) {
  const rows = data.slice(0, 20)
  return (
    <ResponsiveContainer width="100%" height={height}>
      <BarChart
        data={rows}
        layout="vertical"
        margin={{ top: 8, right: 16, bottom: 0, left: 8 }}
      >
        <CartesianGrid strokeDasharray="3 3" stroke="var(--color-border)" />
        <XAxis
          type="number"
          tick={axisStyle}
          tickFormatter={(v) => formatMoneyCompact(v, currency)}
        />
        <YAxis type="category" dataKey="name" tick={axisStyle} width={120} />
        <Tooltip
          formatter={(value) => formatMoney(Math.abs(Number(value)), currency)}
          contentStyle={tooltipStyle}
        />
        <Bar dataKey="total" radius={[0, 3, 3, 0]}>
          {rows.map((g, i) => (
            <Cell key={g.id} fill={colorFor(g, i)} />
          ))}
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  )
}

const tooltipStyle = {
  background: 'var(--color-surface)',
  border: '1px solid var(--color-border)',
  borderRadius: 8,
  fontSize: 12,
  color: 'var(--color-fg)',
}

export { colorFor }
