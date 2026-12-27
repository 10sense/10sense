import type { GetPath } from '@/lib/api'

// netstat's statistics (Diagnostics InterfaceController), shown as a tree
// (`StatisticsTree`) as upstream's Interfaces › Diagnostics › Netstat does.

/** The sections, each a tab of its own: upstream's default first, then its order. */
export const netstatSections = [
  'interfaces',
  'bpf',
  'memory',
  'netisr',
  'protocol',
  'sockets',
] as const
export type NetstatSection = (typeof netstatSections)[number]

/** Where each section is: `netstat -i`, `-B`, `-m`, `-Q`, `-s`, and `-a` with sockstat. */
export const netstatEndpoints = {
  interfaces: '/diagnostics/interface/get_interface_statistics',
  bpf: '/diagnostics/interface/get_bpf_statistics',
  memory: '/diagnostics/interface/get_memory_statistics',
  netisr: '/diagnostics/interface/get_netisr_statistics',
  protocol: '/diagnostics/interface/get_protocol_statistics',
  sockets: '/diagnostics/interface/get_socket_statistics',
} as const satisfies Record<NetstatSection, GetPath>

/** What each answer has its entries under: netstat's name for it, different per command. */
export const netstatTopLevels: Record<NetstatSection, string> = {
  interfaces: 'statistics',
  bpf: 'bpf-statistics',
  memory: 'mbuf-statistics',
  netisr: 'netisr',
  protocol: 'statistics',
  sockets: 'statistics',
}
