import type { GpsFix, PeerRow } from '@shared/zod/services/ntpd.dto'
import { bool, defineModel, text as textField } from '@/lib/model/schema'

export type Peer = PeerRow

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

/** A time server's form (the plugin's `ntp_servers`, upstream's table on services_ntpd.php). */
export const serverModel = defineModel({
  host: textField(),
  prefer: bool(),
  pool: bool(),
  iburst: bool(),
  noselect: bool(),
})

/** A host of the NTP pool project is a pool whatever is stored, as upstream. */
export const isPoolHost = (host: string) => /\.pool\.ntp\.org$/.test(host)
