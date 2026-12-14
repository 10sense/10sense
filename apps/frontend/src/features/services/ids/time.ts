/**
 * A time as upstream's IDS controllers format it, "Y/m/d G:i" in the
 * firewall's time zone, read as the browser's local time: the two are
 * usually the same. In milliseconds; invalid text gives null.
 */
export function firewallTime(value: string): number | null {
  const match = /^(\d{4})\/(\d{1,2})\/(\d{1,2}) (\d{1,2}):(\d{2})$/.exec(value.trim())
  if (!match) return null
  const [, year, month, day, hour, minute] = match.map(Number)
  return new Date(year!, month! - 1, day, hour, minute).getTime()
}
