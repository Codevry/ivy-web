/**
 * Convert an Android ARGB 32-bit signed int (as stored by Ivy Wallet, often
 * negative) into a CSS hex color. We mask the low 24 bits — ignoring alpha —
 * and never sign-extend.
 */
export function androidColorToHex(color: number | null | undefined): string {
  if (color == null || Number.isNaN(color)) return '#9aa3b2'
  const rgb = 0xffffff & color
  return '#' + rgb.toString(16).padStart(6, '0')
}

/** Pick a readable text color (black/white) for a given background hex. */
export function contrastText(hex: string): string {
  const c = hex.replace('#', '')
  if (c.length < 6) return '#000'
  const r = parseInt(c.slice(0, 2), 16)
  const g = parseInt(c.slice(2, 4), 16)
  const b = parseInt(c.slice(4, 6), 16)
  // Perceived luminance.
  const l = (0.299 * r + 0.587 * g + 0.114 * b) / 255
  return l > 0.6 ? '#000000' : '#ffffff'
}
