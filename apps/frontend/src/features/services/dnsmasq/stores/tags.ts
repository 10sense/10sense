import { defineStore } from 'pinia'
import { getJson, postJson, postSearch } from '@/lib/api'
import { DnsmasqDnsmasqDhcp_tagsItem } from '@shared/api/generated/rules/dnsmasq'
import { msg } from '@shared/i18n/message'
import { TagSearchSchema } from '@shared/zod/services/dnsmasq.dto'
import type { ModelValues } from '@/lib/model/wire'
import { schemaFields } from '@/lib/model/schema'
import { modelCheck, recordSlices } from '@/store/slices'
import { tagModel } from '../models'
import { useDnsmasqServiceStore } from './service'
import { useDnsmasqTagListStore } from './tagList'

export interface Tag {
  id: string
  tag: string
  /** What "Tags & Interfaces" matches it by. */
  filterKeys: string[]
}

export const tagName = (form: ModelValues) => String(form.tag ?? '')

/** DHCP tags (`*Tag`): labels that hosts, ranges and options set and match. */
export const useDnsmasqTagsStore = defineStore('services/dnsmasq/tags', () => {
  const tagList = useDnsmasqTagListStore()
  return recordSlices<Tag>({
    apply: () => useDnsmasqServiceStore().apply,
    list: {
      loadFailed: msg('services.dnsmasq.tags.errors.load'),
      async fetch() {
        const { rows } = TagSearchSchema.parse(await postSearch('/dnsmasq/settings/search_tag'))
        return rows.map(({ uuid, tag }) => ({ id: uuid, tag, filterKeys: [uuid] }))
      },
    },
    editor: {
      fields: schemaFields(tagModel),
      verify: modelCheck({ module: 'dnsmasq', controller: 'settings', path: 'dhcp_tags' }),
      rules: DnsmasqDnsmasqDhcp_tagsItem,
      node: 'tag',
      get: (id) =>
        id
          ? getJson('/dnsmasq/settings/get_tag/{uuid}', { uuid: id })
          : getJson('/dnsmasq/settings/get_tag'),
      set: (id, body) =>
        id
          ? postJson('/dnsmasq/settings/set_tag/{uuid}', body, { uuid: id })
          : postJson('/dnsmasq/settings/add_tag', body),
      errors: {
        load: msg('services.dnsmasq.tags.errors.load_one'),
        save: msg('services.dnsmasq.tags.errors.save'),
        rejected: msg('services.dnsmasq.tags.errors.rejected'),
      },
      notify: {
        created: 'services.dnsmasq.tags.notify.created',
        saved: 'services.dnsmasq.tags.notify.saved',
      },
      describe: tagName,
    },
    remove: (uuid) => postJson('/dnsmasq/settings/del_tag/{uuid}', {}, { uuid }),
    removeFailed: (name) => msg('services.dnsmasq.tags.errors.remove', { name }),
    removed: (name) => msg('services.dnsmasq.tags.notify.removed', { name }),
    // The filter lists the tags.
    afterChange: () => tagList.list.load(),
  })
})
