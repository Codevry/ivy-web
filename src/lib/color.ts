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

/**
 * Darken a color just enough to be legible as text on a light background,
 * keeping its hue. Light/pastel colors are clamped to a maximum lightness;
 * already-dark colors are returned unchanged.
 */
export function readableTextColor(hex: string, maxLightness = 0.45): string {
  const c = hex.replace('#', '')
  if (c.length < 6) return hex
  let r = parseInt(c.slice(0, 2), 16) / 255
  let g = parseInt(c.slice(2, 4), 16) / 255
  let b = parseInt(c.slice(4, 6), 16) / 255

  const max = Math.max(r, g, b)
  const min = Math.min(r, g, b)
  let h = 0
  const l = (max + min) / 2
  const d = max - min
  let s = 0
  if (d !== 0) {
    s = d / (1 - Math.abs(2 * l - 1))
    switch (max) {
      case r:
        h = ((g - b) / d) % 6
        break
      case g:
        h = (b - r) / d + 2
        break
      default:
        h = (r - g) / d + 4
    }
    h *= 60
    if (h < 0) h += 360
  }

  if (l <= maxLightness) return hex

  // Recompose at the clamped lightness, same hue and saturation.
  const nl = maxLightness
  const cc = (1 - Math.abs(2 * nl - 1)) * s
  const x = cc * (1 - Math.abs(((h / 60) % 2) - 1))
  const m = nl - cc / 2
  let rp = 0
  let gp = 0
  let bp = 0
  if (h < 60) [rp, gp, bp] = [cc, x, 0]
  else if (h < 120) [rp, gp, bp] = [x, cc, 0]
  else if (h < 180) [rp, gp, bp] = [0, cc, x]
  else if (h < 240) [rp, gp, bp] = [0, x, cc]
  else if (h < 300) [rp, gp, bp] = [x, 0, cc]
  else [rp, gp, bp] = [cc, 0, x]

  const toHex = (v: number) =>
    Math.round((v + m) * 255)
      .toString(16)
      .padStart(2, '0')
  return '#' + toHex(rp) + toHex(gp) + toHex(bp)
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
