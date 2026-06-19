import { getIcon } from '@/lib/icons'
import { androidColorToHex, readableTextColor } from '@/lib/color'

export function IconCircle({
  icon,
  color,
  size = 32,
}: {
  icon: string | null | undefined
  color: number | null | undefined
  size?: number
}) {
  const Icon = getIcon(icon)
  const hex = androidColorToHex(color)
  return (
    <span
      className="inline-flex shrink-0 items-center justify-center rounded-full"
      style={{
        width: size,
        height: size,
        backgroundColor: `${hex}22`,
        color: readableTextColor(hex),
      }}
    >
      <Icon size={size * 0.55} />
    </span>
  )
}

export function EntityChip({
  name,
  icon,
  color,
  muted,
}: {
  name: string
  icon: string | null | undefined
  color: number | null | undefined
  muted?: boolean
}) {
  const hex = androidColorToHex(color)
  const text = readableTextColor(hex)
  const Icon = getIcon(icon)
  return (
    <span
      className="inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-xs font-medium"
      style={{
        backgroundColor: `${hex}1f`,
        color: muted ? undefined : text,
        borderColor: `${text}59`,
      }}
    >
      <Icon size={13} />
      {name}
    </span>
  )
}
