import { formatBitrate } from '@/lib/format'
import { liveSource } from '@/features/app/components/charts/liveSource'
import type { TrafficSample } from '../stores/traffic'

/** An interface shown, named and coloured as everywhere else. */
export interface ShownInterface {
  id: string
  name: string
  colorSlot: number
}

/**
 * The rates of one direction (bits per second) as the store measures them: a
 * line per interface, or with `hosts`, a dot per host that had traffic, named
 * by its address.
 */
export const trafficSource = (
  samples: readonly TrafficSample[],
  interfaces: readonly ShownInterface[],
  direction: 'in' | 'out',
  { hosts = false }: { hosts?: boolean } = {}
) =>
  liveSource(
    ['time', 'interfaceId', 'address', 'in', 'out'],
    samples,
    interfaces.map(({ id, name, colorSlot }) => ({
      name,
      colorSlot,
      value: direction,
      where: [
        { dimension: 'interfaceId', '=': id },
        ...(hosts ? [{ dimension: direction, '>': 0 }] : []),
      ],
      ...(hosts && { label: 'address' }),
      format: formatBitrate,
    }))
  )
