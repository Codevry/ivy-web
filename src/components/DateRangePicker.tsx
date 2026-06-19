import { format } from 'date-fns'
import { Select, Input } from '@/components/ui'
import {
  PRESETS,
  presetRange,
  dayBounds,
  type DateRange,
  type PresetKey,
} from '@/lib/dateRanges'

export function DateRangePicker({
  preset,
  range,
  onChange,
}: {
  preset: PresetKey
  range: DateRange
  onChange: (preset: PresetKey, range: DateRange) => void
}) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <Select
        value={preset}
        onChange={(e) => {
          const key = e.target.value as PresetKey
          onChange(key, key === 'custom' ? range : presetRange(key))
        }}
      >
        {PRESETS.map((p) => (
          <option key={p.key} value={p.key}>
            {p.label}
          </option>
        ))}
      </Select>
      {preset === 'custom' && (
        <>
          <Input
            type="date"
            className="w-auto"
            value={range.from ? format(range.from, 'yyyy-MM-dd') : ''}
            onChange={(e) =>
              onChange('custom', { ...range, from: dayBounds(e.target.value, 'from') })
            }
          />
          <span className="text-[var(--color-muted)]">–</span>
          <Input
            type="date"
            className="w-auto"
            value={range.to ? format(range.to, 'yyyy-MM-dd') : ''}
            onChange={(e) =>
              onChange('custom', { ...range, to: dayBounds(e.target.value, 'to') })
            }
          />
        </>
      )}
    </div>
  )
}
