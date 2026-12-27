<script setup lang="ts">
import { computed } from 'vue'
import type { Option } from '@shared/zod/common.dto'
import { selectOnFocus } from '@/features/app/composables/selectOnFocus'

/**
 * A select with a search, without a label: for filters, next to a `<label for>`.
 * A small one is as wide as its longest option. Something stays chosen.
 * The `option` slot draws an option in the list; without it, it is its label.
 */
const props = defineProps<{ id: string; options: Option[]; small?: boolean }>()
const model = defineModel<string>({ required: true })
defineSlots<{ option?(props: { option: Option }): unknown }>()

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
    >
      <template
        v-if="$slots.option"
        #item="{ props: itemProps, internalItem }"
      >
        <v-list-item
          v-bind="itemProps"
          :title="undefined"
        >
          <slot
            name="option"
            :option="internalItem.raw"
          />
        </v-list-item>
      </template>
    </v-autocomplete>
  </div>
</template>
