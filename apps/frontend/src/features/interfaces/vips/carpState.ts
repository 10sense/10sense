import { mdiClose, mdiInformation, mdiPlay } from '@mdi/js'

/** Upstream's icon of a CARP state; the firewall's text names the state. */
export function carpStateIcon(status: string) {
  if (status === 'MASTER') return { icon: mdiPlay, class: 'text-success' }
  if (status === 'BACKUP') return { icon: mdiPlay, class: 'text-medium-emphasis' }
  if (status === 'DISABLED') return { icon: mdiClose, class: 'text-error' }
  return { icon: mdiInformation, class: 'text-medium-emphasis' }
}
