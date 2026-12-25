import { defineStore } from 'pinia'
import { InterfacesGreGreItem } from '@shared/api/generated/rules/interfaces'
import { msg } from '@shared/i18n/message'
import { GreSearchSchema } from '@shared/zod/interfaces/devices.dto'
import { deviceRecords, firstOf } from '../deviceRecords'
import { greModel } from '../models'
import { linkAddressesSlice } from '../linkAddresses'

export interface Gre {
  id: string
  /** The device upstream numbers, e.g. `gre0`. */
  device: string
  /** The local end: an interface or virtual IP key, or an address. */
  localAddress: string
  remoteAddress: string
  description: string
}

/** GRE tunnels (GreSettingsController). */
export const useGreStore = defineStore('interfaces/devices/gre', () => ({
  ...deviceRecords<Gre>({
    endpoints: {
      search: '/interfaces/gre_settings/search_item',
      get: '/interfaces/gre_settings/get_item',
      getOne: '/interfaces/gre_settings/get_item/{uuid}',
      set: '/interfaces/gre_settings/set_item/{uuid}',
      add: '/interfaces/gre_settings/add_item',
      del: '/interfaces/gre_settings/del_item/{uuids}',
      reconfigure: '/interfaces/gre_settings/reconfigure',
    },
    node: 'gre',
    model: greModel,
    rules: InterfacesGreGreItem,
    check: { controller: 'gre_settings', path: 'gre', named: ['greif'] },
    rows: (answer) =>
      GreSearchSchema.parse(answer).rows.map((row) => ({
        id: row.uuid,
        device: row.greif,
        localAddress: row['local-addr'],
        remoteAddress: row['remote-addr'],
        description: row.descr,
      })),
    describe: (form) => firstOf(form.descr, form.greif, form['remote-addr']),
    messages: {
      loadFailed: msg('interfaces.tunnels.gre.errors.load'),
      load: msg('interfaces.tunnels.gre.errors.load_one'),
      save: msg('interfaces.tunnels.gre.errors.save'),
      rejected: msg('interfaces.tunnels.gre.errors.rejected'),
      remove: (name) => msg('interfaces.tunnels.gre.errors.remove', { name }),
      removed: (name) => msg('interfaces.tunnels.gre.notify.removed', { name }),
      created: 'interfaces.tunnels.gre.notify.created',
      saved: 'interfaces.tunnels.gre.notify.saved',
      applied: 'interfaces.tunnels.gre.applied',
    },
    applyId: 'gre',
  }),
  addresses: linkAddressesSlice(
    '/interfaces/gre_settings/get_if_options',
    msg('interfaces.tunnels.errors.addresses')
  ),
}))
