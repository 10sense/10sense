import type { ModelField } from '@/lib/model/wire'

// The tools' forms (controllers/OPNsense/Diagnostics/forms), in their order.
// Keys are model paths, as the generated rules (rules/diagnostics) name them.

export const pingFields: readonly ModelField[] = [
  { key: 'settings.hostname', kind: 'text' },
  { key: 'settings.fam', kind: 'select' },
  { key: 'settings.source_address', kind: 'text' },
  { key: 'settings.packetsize', kind: 'number' },
  { key: 'settings.disable_frag', kind: 'check' },
  { key: 'settings.interval', kind: 'number' },
  { key: 'settings.description', kind: 'text' },
]

export const traceFields: readonly ModelField[] = [
  { key: 'settings.hostname', kind: 'text' },
  { key: 'settings.ipproto', kind: 'select' },
  { key: 'settings.protocol', kind: 'select' },
  { key: 'settings.source_address', kind: 'text' },
]

export const probeFields: readonly ModelField[] = [
  { key: 'settings.hostname', kind: 'text' },
  { key: 'settings.port', kind: 'number' },
  { key: 'settings.ipproto', kind: 'select' },
  { key: 'settings.source_address', kind: 'text' },
  { key: 'settings.source_port', kind: 'number' },
  { key: 'settings.showtext', kind: 'check' },
]

export const dnsFields: readonly ModelField[] = [
  { key: 'settings.hostname', kind: 'text' },
  { key: 'settings.server', kind: 'text' },
]
