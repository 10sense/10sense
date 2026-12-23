<script setup lang="ts">
import { computed } from 'vue'
import { selectOnFocus } from '@/features/app/composables/selectOnFocus'

/** One value of `options`; a small one is as wide as its longest option. */
const props = defineProps<{ id: string; options: string[]; small?: boolean }>()
const model = defineModel<string>({ required: true })

const width = computed(() =>
  props.small
    ? `calc(${Math.max(...props.options.map((option) => option.length))}ch + 4.5rem)`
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
      auto-select-first
      hide-details
      @focus="selectOnFocus"
      @update:model-value="(value: string | null) => value != null && (model = value)"
    />
  </div>
</template>
