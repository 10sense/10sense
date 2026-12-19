<script setup lang="ts">
import { computed } from 'vue'
import type { Option } from '@shared/zod/common.dto'

/**
 * Several options of a filter, as chips, without a label: next to a
 * `<label for>`, as `OptionSelect`. None chosen is `placeholder`, e.g. "All zones".
 */
const props = defineProps<{ id: string; options: Option[]; placeholder: string }>()
const model = defineModel<string[]>({ required: true })

/** As wide as its placeholder or longest option, as `OptionSelect`. */
const width = computed(() => {
  const texts = [props.placeholder, ...props.options.map((o) => o.label)]
  return `calc(${Math.max(...texts.map((text) => text.length))}ch + 5rem)`
})
</script>

<template>
  <!-- Escape closes the list, not the drawer around it. -->
  <div
    :style="{ minWidth: width }"
    @keydown.esc.stop
  >
    <v-autocomplete
      :id="id"
      v-model="model"
      :items="options"
      item-title="label"
      item-value="value"
      :placeholder="placeholder"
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
    </v-autocomplete>
  </div>
</template>
