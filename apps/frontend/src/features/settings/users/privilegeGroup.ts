import type { Option } from '@shared/zod/common.dto'

/**
 * "System: Deny config write" takes the right to change anything away. It is not
 * in "System", or selecting that whole area would do so unnoticed.
 */
const DENY_WRITE = 'user-config-readonly'

/** The area of a privilege, for a `MultiSelectField`: "Diagnostics: ARP Table" is in "Diagnostics". */
export function privilegeGroup({ value, label }: Option): string | undefined {
  const colon = label.indexOf(':')
  return colon > 0 && value !== DENY_WRITE ? label.slice(0, colon).trim() : undefined
}
