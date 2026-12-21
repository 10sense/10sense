import { timeSource } from '@/features/app/components/charts/timeSource'
import type { ClientCounts } from '../stores/unboundOverview'

/**
 * DNS queries over time by client, the busiest first, then all the others
 * together (`other`). A client is named by its host name, or by its address
 * where another client has the same name.
 */
export const unboundClientsSource = ({ times, clients }: ClientCounts, other: string) =>
  timeSource(
    times,
    clients.map(({ address, name, values }, i) => {
      const isTwice = clients.filter((client) => client.name === name).length > 1
      return {
        name: address ? (isTwice ? address : name) : other,
        colorSlot: i + 1,
        values,
      }
    })
  )
