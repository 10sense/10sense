<script setup lang="ts">
import type { Option } from '@shared/zod/common.dto'

/** The checkboxes of a `MultiSelectField`, which names them. */
defineProps<{
  options: Option[]
  invalid?: boolean
  /** Draws a line under the option with this value. */
  lineAfter?: string
}>()
const model = defineModel<string[]>({ required: true })
</script>

<template>
  <div>
    <v-checkbox
      v-for="option in options"
      :key="option.value"
      v-model="model"
      :class="{ 'border-b pb-2 mb-2': option.value === lineAfter }"
      :value="option.value"
      :label="option.label"
      :error="invalid"
      :aria-invalid="invalid ? 'true' : undefined"
      hide-details
    />
  </div>
</template>
