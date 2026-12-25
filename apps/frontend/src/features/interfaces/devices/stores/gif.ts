import { defineStore } from 'pinia'
import { InterfacesGifGifItem } from '@shared/api/generated/rules/interfaces'
import { msg } from '@shared/i18n/message'
import { GifSearchSchema } from '@shared/zod/interfaces/devices.dto'
import { deviceRecords, firstOf } from '../deviceRecords'
import { gifModel } from '../models'
import { linkAddressesSlice } from '../linkAddresses'

export interface Gif {
  id: string
  /** The device upstream numbers, e.g. `gif0`. */
  device: string
  /** The local end: an interface or virtual IP key, or an address. */
  localAddress: string
  remoteAddress: string
  description: string
}

/** GIF tunnels (GifSettingsController). */
export const useGifStore = defineStore('interfaces/devices/gif', () => ({
  ...deviceRecords<Gif>({
    endpoints: {
      search: '/interfaces/gif_settings/search_item',
      get: '/interfaces/gif_settings/get_item',
      getOne: '/interfaces/gif_settings/get_item/{uuid}',
      set: '/interfaces/gif_settings/set_item/{uuid}',
      add: '/interfaces/gif_settings/add_item',
      del: '/interfaces/gif_settings/del_item/{uuids}',
      reconfigure: '/interfaces/gif_settings/reconfigure',
    },
    node: 'gif',
    model: gifModel,
    rules: InterfacesGifGifItem,
    check: { controller: 'gif_settings', path: 'gif', named: ['gifif'] },
    rows: (answer) =>
      GifSearchSchema.parse(answer).rows.map((row) => ({
        id: row.uuid,
        device: row.gifif,
        localAddress: row['local-addr'],
        remoteAddress: row['remote-addr'],
        description: row.descr,
      })),
    describe: (form) => firstOf(form.descr, form.gifif, form['remote-addr']),
    messages: {
      loadFailed: msg('interfaces.tunnels.gif.errors.load'),
      load: msg('interfaces.tunnels.gif.errors.load_one'),
      save: msg('interfaces.tunnels.gif.errors.save'),
      rejected: msg('interfaces.tunnels.gif.errors.rejected'),
      remove: (name) => msg('interfaces.tunnels.gif.errors.remove', { name }),
      removed: (name) => msg('interfaces.tunnels.gif.notify.removed', { name }),
      created: 'interfaces.tunnels.gif.notify.created',
      saved: 'interfaces.tunnels.gif.notify.saved',
      applied: 'interfaces.tunnels.gif.applied',
    },
    applyId: 'gif',
  }),
  addresses: linkAddressesSlice(
    '/interfaces/gif_settings/get_if_options',
    msg('interfaces.tunnels.errors.addresses')
  ),
}))
