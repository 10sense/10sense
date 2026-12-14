<script setup lang="ts">
import { computed, onMounted } from 'vue'
import { useTranslation } from 'i18next-vue'
import { FontAwesomeIcon } from '@fortawesome/vue-fontawesome'
import { faTag } from '@fortawesome/free-solid-svg-icons'
import Multiselect from '@/features/app/components/multiselect'
import InterfaceBadge from '@/features/app/components/interfaces/InterfaceBadge.vue'
import type { Option } from '@shared/zod/common.dto'
import { useDnsmasqSettingsStore } from '../stores/settings'
import { useDnsmasqTagListStore } from '../stores/tagList'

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
  if (!tagList.list.data) void tagList.list.load()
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
const current = computed(() => choices.value.filter(({ value }) => model.value.includes(value)))
/** As wide as its placeholder or longest choice, as `OptionSelect`. */
const width = computed(() => {
  const texts = [
    t('services.dnsmasq.filter.placeholder'),
    ...choices.value.map(({ label }) => label),
  ]
  return `calc(${Math.max(...texts.map((text) => text.length))}ch + 3.5rem)`
})
</script>

<template>
  <!-- Escape closes the list, not the drawer around it. -->
  <div
    class="select-sm small"
    :style="{ minWidth: width }"
    @keydown.esc.stop
  >
    <Multiselect
      :id="id"
      :model-value="current"
      :options="groups"
      group-values="items"
      group-label="label"
      :group-select="false"
      track-by="value"
      :custom-label="(option: Choice) => option.label"
      multiple
      :close-on-select="false"
      :show-labels="false"
      :max-height="240"
      :placeholder="$t('services.dnsmasq.filter.placeholder')"
      @update:model-value="model = ($event as Choice[]).map(({ value }) => value)"
    >
      <template #option="{ option }">
        <span
          v-if="option.$isLabel"
          class="fw-semibold"
          >{{ option.$groupLabel }}</span
        >
        <InterfaceBadge
          v-else-if="option.kind === 'interface'"
          :name="option.label"
        />
        <span v-else
          ><FontAwesomeIcon
            :icon="faTag"
            class="me-1 text-body-secondary"
            aria-hidden="true"
          />{{ option.label }}</span
        >
      </template>
      <template #noResult>{{ $t('app.multiselect.no_matches') }}</template>
      <template #noOptions>{{ $t('app.multiselect.no_options') }}</template>
    </Multiselect>
  </div>
</template>

<style scoped lang="scss" src="@/features/app/components/multiselect/field.scss"></style>
