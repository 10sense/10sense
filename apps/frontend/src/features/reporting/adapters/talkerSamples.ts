import { formatBitrate } from '@/lib/format'
import { liveSource } from '@/features/app/components/charts/liveSource'

/** One direction of a host's rates so far (bits per second, see `useTalkerHistory`). */
export const talkerSource = (
  samples: readonly { time: number; in: number; out: number }[],
  direction: 'in' | 'out',
  { name, colorSlot }: { name: string; colorSlot: number }
) =>
  liveSource(['time', 'in', 'out'], samples, [
    { name, colorSlot, value: direction, format: formatBitrate },
  ])
