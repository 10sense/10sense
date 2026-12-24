<script setup lang="ts">
import { computed } from 'vue'
import type { Option } from '@shared/zod/common.dto'
import { selectOnFocus } from '@/features/app/composables/selectOnFocus'

/**
 * A select with a search, without a label: for filters, next to a `<label for>`.
 * A small one is as wide as its longest option. Something stays chosen.
 */
const props = defineProps<{ id: string; options: Option[]; small?: boolean }>()
const model = defineModel<string>({ required: true })

const width = computed(() =>
  props.small
    ? `calc(${Math.max(4, ...props.options.map(({ label }) => label.length))}ch + 4.5rem)`
    : undefined
)
</script>

<template>
  <!-- Escape closes the list, not the drawer around it. -->
  <div
    :style="{ width }"
    @keydown.esc.stop
  >
    <v-autocomplete
      :id="id"
      :model-value="model"
      :items="options"
      item-title="label"
      item-value="value"
      auto-select-first
      hide-details
      @focus="selectOnFocus"
      @update:model-value="(value: string | null) => value != null && (model = value)"
    />
  </div>
</template>
