import type { GpsFix, PeerRow } from '@shared/zod/services/ntpd.dto'

export type Peer = PeerRow

/** What the peer table's columns, status symbols and connection types mean (`/ntpd/service/meta`). */
export interface NtpMeta {
  /** A column's description, by its key. */
  key: Record<string, string>
  /** A status symbol's name and description. */
  status: Record<string, { name: string; description: string }>
  /** A connection type's description, by its letter. */
  connectionType: Record<string, string>
}

/** A coordinate: decimal degrees, and degrees with minutes and hemisphere. */
export interface Coordinate {
  decimal: string
  position: string
}

/** What the GPS clock reported, as far as it did. */
export interface GpsInfo {
  latitude?: Coordinate
  longitude?: Coordinate
  /** For the link to the map. */
  map?: string
  /** Decimal degrees, "52.37403, 4.88969": the form maps and GPS tools take. */
  location?: string
  altitude?: string
  satellites?: { inView: string; inUse: string }
}

const text = (value: string | number | undefined) => (value === undefined ? '' : String(value))

/** "52.37403" and "52° 22.44180N", as upstream writes a coordinate. */
function coordinate(
  decimal: number,
  degrees: string | number | undefined,
  minutes: string | number | undefined,
  hemisphere: string | number | undefined
): Coordinate {
  const min = typeof minutes === 'number' ? minutes.toFixed(5) : text(minutes)
  return { decimal: decimal.toFixed(5), position: `${text(degrees)}° ${min}${text(hemisphere)}` }
}

/**
 * What the GPS fix shows, as upstream's Status page does: nothing without a
 * valid fix (`ok`; a GGA fix quality of "0" means none), otherwise each value
 * the sentence carried.
 */
export function gpsInfo(fix: GpsFix): GpsInfo | null {
  if (!fix.ok || fix.ok === '0') return null
  const info: GpsInfo = {}
  if (fix.lat !== undefined && fix.lon !== undefined) {
    info.latitude = coordinate(fix.lat, fix.lat_deg, fix.lat_min, fix.lat_dir)
    info.longitude = coordinate(fix.lon, fix.lon_deg, fix.lon_min, fix.lon_dir)
    info.map = `https://maps.google.com/?q=${fix.lat},${fix.lon}`
    info.location = `${fix.lat.toFixed(5)}, ${fix.lon.toFixed(5)}`
  }
  if (fix.alt !== undefined) info.altitude = `${text(fix.alt)} ${text(fix.alt_unit)}`.trim()
  const inUse = text(fix.sat)
  const inView = text(fix.gps_satview)
  if (inUse || inView) info.satellites = { inView, inUse }
  return info
}
