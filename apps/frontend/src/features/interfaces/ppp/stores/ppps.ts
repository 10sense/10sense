import { defineStore } from 'pinia'
import { msg, text } from '@shared/i18n/message'
import { PppRowsSchema, PppSaveSchema } from '@shared/zod/interfaces/ppp.dto'
import { getJson, postJson } from '@/lib/api'
import { actionSlice, listSlice } from '@/store/slices'

export interface Ppp {
  /** The device, e.g. pppoe0. */
  id: string
  type: string
  links: string
  description: string
  /** The interface on the link, e.g. wan; null when none is. */
  assigned: string | null
}

/**
 * The point-to-point links of every type (the plugin's `ppps`: the legacy
 * interfaces_ppps.php): their list and their removal. Each kind's form has its
 * own store: `useLinkStore` for PPPoE, PPTP and L2TP, `useModemStore` for a
 * modem. Removing takes effect at once, as on that page: there is no apply.
 */
export const usePppListStore = defineStore('interfaces/ppp', () => {
  const list = listSlice<Ppp>({
    loadFailed: msg('interfaces.ppp.errors.load'),
    async fetch() {
      return PppRowsSchema.parse(await getJson('/tensense/ppps/search')).rows
    },
  })

  const removal = actionSlice<[id: string]>({
    failed: (id) => msg('interfaces.ppp.errors.remove', { name: id }),
    done: (id) => msg('interfaces.ppp.notify.removed', { name: id }),
    async run(id) {
      const answer = PppSaveSchema.parse(await postJson('/tensense/ppps/del/{id}', {}, { id }))
      // In use: the firewall says by which interface.
      if (answer.result !== 'deleted') return (answer.messages ?? []).map(text)
      await list.load()
    },
  })

  return { list, removal }
})
