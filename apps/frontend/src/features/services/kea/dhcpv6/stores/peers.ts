import { defineStore } from 'pinia'
import { getJson, postJson, postSearch } from '@/lib/api'
import { actionSlice, listSlice, modelCheck, modelEditorSlice } from '@/store/slices'
import { msg } from '@shared/i18n/message'
import { SaveResultSchema } from '@shared/zod/common.dto'
import { PeerSearchSchema, type PeerSearchRow } from '@shared/zod/services/kea.dto'
import type { ModelValues } from '@/lib/modelForm'
import { schemaFields } from '@/lib/modelSchema'
import { peerModel } from '../models'
import { useKeaServiceStore } from '../../stores/service'

export interface Peer {
  id: string
  name: string
  /** The role's name, e.g. "Primary". */
  role: string
  url: string
}

function toPeer(row: PeerSearchRow): Peer {
  const { uuid: id, name, url } = row
  return { id, name, role: row['%role'] || row.role, url }
}

const name = (form: ModelValues) => String(form.name ?? '')

/** The servers of a high-availability pair (Dhcpv6Controller, `*Peer`). */
export const useKeaPeers6Store = defineStore('services/kea/dhcpv6/peers', () => {
  const service = useKeaServiceStore()

  const list = listSlice<Peer>({
    loadFailed: msg('services.kea.dhcpv6.peers.errors.load'),
    async fetch() {
      const { rows } = PeerSearchSchema.parse(await postSearch('/kea/dhcpv6/search_peer'))
      return rows.map(toPeer)
    },
  })

  async function changed() {
    service.apply.mark()
    await list.load()
  }

  const editor = modelEditorSlice({
    fields: schemaFields(peerModel),
    node: 'peer',
    get: (id) =>
      id ? getJson('/kea/dhcpv6/get_peer/{uuid}', { uuid: id }) : getJson('/kea/dhcpv6/get_peer'),
    set: (id, body) =>
      id
        ? postJson('/kea/dhcpv6/set_peer/{uuid}', body, { uuid: id })
        : postJson('/kea/dhcpv6/add_peer', body),
    verify: modelCheck({ module: 'kea', controller: 'dhcpv6', path: 'ha_peers.peer' }),
    errors: {
      load: msg('services.kea.dhcpv6.peers.errors.load_one'),
      save: msg('services.kea.dhcpv6.peers.errors.save'),
      rejected: msg('services.kea.dhcpv6.peers.errors.rejected'),
    },
    notify: {
      created: 'services.kea.dhcpv6.peers.notify.created',
      saved: 'services.kea.dhcpv6.peers.notify.saved',
    },
    describe: name,
    onSaved: changed,
  })

  const removal = actionSlice<[id: string, name: string]>({
    failed: (_, name) => msg('services.kea.dhcpv6.peers.errors.remove', { name }),
    done: (_, name) => msg('services.kea.dhcpv6.peers.notify.removed', { name }),
    async run(uuid) {
      const { result } = SaveResultSchema.parse(
        await postJson('/kea/dhcpv6/del_peer/{uuid}', {}, { uuid })
      )
      if (result !== 'deleted') return []
      await changed()
    },
  })

  return { list, editor, removal }
})
