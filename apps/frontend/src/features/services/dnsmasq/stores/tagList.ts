import { computed } from 'vue'
import { defineStore } from 'pinia'
import { getJson } from '@/lib/api'
import { dataSlice } from '@/store/slices'
import { msg } from '@shared/i18n/message'
import { TagListSchema } from '@shared/zod/services/dnsmasq.dto'
import type { Option } from '@shared/zod/common.dto'

/**
 * What the lists filter on (SettingsController `get_tag_list`): DHCP tags by
 * uuid and interfaces by key, as upstream's "Tags & Interfaces". For dnsmasq,
 * an interface is a tag too.
 */
export const useDnsmasqTagListStore = defineStore('services/dnsmasq/tag-list', () => {
  const list = dataSlice<{ tags: Option[]; interfaces: Option[] }>({
    loadFailed: msg('services.dnsmasq.errors.tag_list'),
    async fetch() {
      const { tags, interfaces } = TagListSchema.parse(
        await getJson('/dnsmasq/settings/get_tag_list')
      )
      return {
        tags: tags.items,
        // lo0 is not an interface a range or an option can serve.
        interfaces: interfaces.items.filter(({ value }) => value !== 'lo0'),
      }
    },
  })

  const tags = computed(() => list.data?.tags ?? [])
  const interfaces = computed(() => list.data?.interfaces ?? [])

  return { list, tags, interfaces }
})
