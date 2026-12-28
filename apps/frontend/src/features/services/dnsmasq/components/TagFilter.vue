<script setup lang="ts">
import { computed, onMounted } from 'vue'
import { useTranslation } from 'i18next-vue'
import LoadErrorNotice from '@/features/app/components/LoadErrorNotice.vue'
import InterfaceBadge from '@/features/app/components/interfaces/InterfaceBadge.vue'
import type { Option } from '@shared/zod/common.dto'
import { useDnsmasqSettingsStore } from '../stores/settings'
import { useDnsmasqTagListStore } from '../stores/tagList'
import { mdiTag } from '@mdi/js'

/**
 * Upstream's "Tags & Interfaces" filter: chooses DHCP tags (by uuid) and
 * interfaces (by key), which dnsmasq treats as tags too. A row matches when it
 * has one of them. Only the interfaces Dnsmasq serves DHCP on are offered,
 * plus any already chosen. `noInterfaces` leaves the interfaces out, for lists
 * that have none.
 */
const props = defineProps<{ id: string; noInterfaces?: boolean }>()
const model = defineModel<string[]>({ required: true })

const { t } = useTranslation()
const tagList = useDnsmasqTagListStore()
const settings = useDnsmasqSettingsStore()
onMounted(() => {
  if (!tagList.list.data || tagList.list.error) void tagList.list.load()
  if (!props.noInterfaces && !settings.form.saved && !settings.form.loading) {
    void settings.form.load()
  }
})

const interfaces = computed(() =>
  tagList.interfaces.filter(
    ({ value }) => settings.servesDhcp(value) || model.value.includes(value)
  )
)

type Kind = 'interface' | 'tag'
interface Choice extends Option {
  kind: Kind
}

const groups = computed(() =>
  [
    ...(props.noInterfaces
      ? []
      : [
          {
            label: t('services.dnsmasq.filter.interfaces'),
            items: interfaces.value.map((o): Choice => ({ ...o, kind: 'interface' })),
          },
        ]),
    {
      label: t('services.dnsmasq.filter.tags'),
      items: tagList.tags.map((o): Choice => ({ ...o, kind: 'tag' })),
    },
  ].filter(({ items }) => items.length > 0)
)
const choices = computed(() => groups.value.flatMap(({ items }) => items))
/** The groups' names as subheaders, then their choices. */
const items = computed(() =>
  groups.value.flatMap(({ label, items }) => [{ type: 'subheader' as const, label }, ...items])
)
/** As wide as its placeholder or longest choice, as `OptionSelect`. */
const width = computed(() => {
  const texts = [
    t('services.dnsmasq.filter.placeholder'),
    ...choices.value.map(({ label }) => label),
  ]
  return `calc(${Math.max(...texts.map((text) => text.length))}ch + 5rem)`
})
</script>

<template>
  <!-- Escape closes the list, not the drawer around it. -->
  <div
    :style="{ minWidth: width }"
    @keydown.esc.stop
  >
    <LoadErrorNotice :error="tagList.list.error">
      <v-autocomplete
        :id="id"
        v-model="model"
        :items="items"
        item-title="label"
        item-value="value"
        :placeholder="$t('services.dnsmasq.filter.placeholder')"
        :no-data-text="$t('app.multiselect.no_matches')"
        multiple
        chips
        hide-details
      >
        <template #chip="{ props: chipProps, internalItem: item }">
          <v-chip
            v-bind="chipProps"
            :close-label="$t('app.multiselect.remove', { value: item.title })"
            closable
          />
        </template>
        <template #item="{ props: itemProps, internalItem: item }">
          <v-list-item
            v-bind="itemProps"
            :title="undefined"
          >
            <InterfaceBadge
              v-if="'kind' in item.raw && item.raw.kind === 'interface'"
              :name="item.title"
            />
            <span v-else
              ><v-icon
                :icon="mdiTag"
                class="me-1 text-medium-emphasis"
                aria-hidden="true"
              />{{ item.title }}</span
            >
          </v-list-item>
        </template>
      </v-autocomplete>
    </LoadErrorNotice>
  </div>
</template>
