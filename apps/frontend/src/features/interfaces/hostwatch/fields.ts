import type { ModelField } from '@/lib/model/wire'

/** general.xml, in its order. */
export const hostwatchFields: readonly ModelField[] = [
  { key: 'general.enabled', kind: 'check' },
  { key: 'general.interface', kind: 'interfaces' },
  { key: 'general.promisc', kind: 'check' },
  { key: 'general.verbose', kind: 'check' },
  { key: 'general.expire4_interval', kind: 'number' },
  { key: 'general.expire6_interval', kind: 'number' },
  { key: 'general.skip_nets', kind: 'tags' },
]
