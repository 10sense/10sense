import type { Option } from '@shared/zod/common.dto'

/** The area of a privilege, for a `MultiSelectField`: "Diagnostics: ARP Table" is in "Diagnostics". */
export function privilegeGroup({ label }: Option): string | undefined {
  const colon = label.indexOf(':')
  return colon > 0 ? label.slice(0, colon).trim() : undefined
}
