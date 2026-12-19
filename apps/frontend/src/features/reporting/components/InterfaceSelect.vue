<script setup lang="ts">
import { computed } from 'vue'
import type { Option } from '@shared/zod/common.dto'
import InterfaceBadge from '@/features/app/components/interfaces/InterfaceBadge.vue'

/**
 * Chooses one network interface, shown as a badge in the colour that
 * `provideInterfaceColors` gives it, or none (''). `InterfaceMultiselect` is
 * for several.
 */
const props = defineProps<{
  id: string
  options: Option[]
  /** What choosing none means. */
  placeholder: string
  small?: boolean
}>()
const model = defineModel<string>({ required: true })

const chosen = computed(() =>
  props.options.some(({ value }) => value === model.value) ? model.value : null
)
const width = computed(() => {
  const lengths = props.options.map(({ label }) => label.length)
  return props.small
    ? `calc(${Math.max(props.placeholder.length, ...lengths)}ch + 6rem)`
    : undefined
})
</script>

<template>
  <!-- Escape closes the list, not the drawer around it. -->
  <div
    :style="{ width }"
    @keydown.esc.stop
  >
    <v-autocomplete
      :id="id"
      :model-value="chosen"
      :items="options"
      item-title="label"
      item-value="value"
      :placeholder="placeholder"
      :no-data-text="$t('app.interfaces.no_matches')"
      clearable
      hide-details
      @update:model-value="model = $event ?? ''"
    >
      <template #selection="{ internalItem: item }">
        <InterfaceBadge :name="item.title" />
      </template>
      <template #item="{ props: itemProps, internalItem: item }">
        <v-list-item
          v-bind="itemProps"
          :title="undefined"
        >
          <InterfaceBadge :name="item.title" />
        </v-list-item>
      </template>
    </v-autocomplete>
  </div>
</template>
