/** Relative time for directory/River meta — shared so absolute dates stay on records. */
export function formatRelativeTime(value: string): string {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return ''

  const elapsedSeconds = Math.round((date.getTime() - Date.now()) / 1000)
  const units: Array<[Intl.RelativeTimeFormatUnit, number]> = [
    ['year', 60 * 60 * 24 * 365],
    ['month', 60 * 60 * 24 * 30],
    ['week', 60 * 60 * 24 * 7],
    ['day', 60 * 60 * 24],
    ['hour', 60 * 60],
    ['minute', 60],
  ]
  const formatter = new Intl.RelativeTimeFormat(undefined, { numeric: 'auto' })
  const [unit, seconds] =
    units.find(([, unitSeconds]) => Math.abs(elapsedSeconds) >= unitSeconds) ?? ['minute', 60]

  return formatter.format(Math.round(elapsedSeconds / seconds), unit)
}

/** ACTIVE → Active, SUSPENDED_OWNER → Suspended Owner (prefer entity-specific maps when nuance matters). */
export function humanizeEnumLabel(value: string): string {
  return value
    .split('_')
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1).toLowerCase())
    .join(' ')
}
