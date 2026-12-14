import { defineStore } from 'pinia'
import { postSearch } from '@/lib/api'
import { listSlice } from '@/store/slices'
import { msg } from '@shared/i18n/message'
import { PfsyncNodesSchema } from '@shared/zod/interfaces/vip.dto'

export interface PfsyncNode {
  /** The node's pfsync host id. */
  hostId: string
  /** This firewall. */
  self: boolean
}

/** The pfsync nodes of the cluster (Diagnostics InterfaceController::getPfsyncNodesAction). */
export const usePfsyncStore = defineStore('interfaces/pfsync', () => ({
  list: listSlice<PfsyncNode>({
    loadFailed: msg('interfaces.vips.pfsync.errors.load'),
    async fetch() {
      const answer = PfsyncNodesSchema.parse(
        await postSearch('/diagnostics/interface/get_pfsync_nodes')
      )
      return answer.rows.map((row) => ({
        hostId: row.creatorid,
        self: row.this === true || row.this === 1 || row.this === '1',
      }))
    },
  }),
}))
