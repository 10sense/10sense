import { text } from '@shared/i18n/message'
import type { RowStatus } from '@/features/app/components/table/status'
import type { Peer } from './models'

/**
 * The dot of a peer, labelled with its status name: green for the peer the
 * clock follows and those that could take over, amber for one that is
 * off the cluster, red for one that delivers a wrong time, grey otherwise.
 */
export function peerStatus(peer: Peer, name: string): RowStatus {
  const label = text(name || peer.status.trim())
  switch (peer.status) {
    case '*':
    case '+':
    case 'o':
    case '#':
      return { severity: 'success', label }
    case '-':
      return { severity: 'warning', label }
    case 'x':
      return { severity: 'danger', label }
    default:
      return { severity: 'secondary', label }
  }
}
