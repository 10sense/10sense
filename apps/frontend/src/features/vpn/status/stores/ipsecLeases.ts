import { defineStore } from 'pinia'
import { getJson } from '@/lib/api'
import type { RowStatus } from '@/features/app/components/table/status'
import { listSlice } from '@/store/slices'
import { msg } from '@shared/i18n/message'
import { IpsecLeasesSchema } from '@shared/zod/vpn/status.dto'
import { states, text } from './values'

/** An address of a pool, handed to a client or free. */
export interface IpsecLease {
  id: string
  address: string
  pool: string
  user: string
  online: boolean
  status: RowStatus
}

/** An offline lease is no fault: grey, not red. */
const offline: RowStatus = { severity: 'secondary', label: states.offline.label }

/** The addresses of IPsec's pools (LeasesController::searchAction). */
export const useIpsecLeasesStore = defineStore('vpn/status/ipsec-leases', () => {
  const list = listSlice<IpsecLease>({
    loadFailed: msg('vpn.status.ipsec_leases.errors.load'),
    async fetch() {
      const { rows } = IpsecLeasesSchema.parse(await getJson('/ipsec/leases/search'))
      return rows.map((row) => ({
        id: `${row.pool}:${row.address}`,
        address: row.address,
        pool: row.pool,
        user: text(row.user),
        online: row.online,
        status: row.online ? states.online : offline,
      }))
    },
  })

  return { list }
})
