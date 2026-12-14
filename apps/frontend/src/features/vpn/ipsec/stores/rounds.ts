import type { AuthSearchRow } from '@shared/zod/vpn/ipsec.dto'

/** A round of local or remote authentication, as listed under its connection. */
export interface Round {
  id: string
  enabled: boolean
  description: string
  round: string
  /** The method's label, e.g. "Pre-Shared Key". */
  auth: string
}

export function toRound(row: AuthSearchRow): Round {
  return {
    id: row.uuid,
    enabled: row.enabled === '1',
    description: row.description,
    round: row.round,
    auth: row['%auth'] || row.auth,
  }
}
