<script setup lang="ts">
import { BFormCheckbox, BFormCheckboxGroup } from 'bootstrap-vue-next'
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
  <BFormCheckboxGroup
    v-model="model"
    :state="invalid ? false : null"
    stacked
  >
    <BFormCheckbox
      v-for="option in options"
      :key="option.value"
      :class="{ 'border-bottom pb-2 mb-2': option.value === lineAfter }"
      :value="option.value"
      :aria-invalid="invalid ? 'true' : undefined"
    >
      {{ option.label }}
    </BFormCheckbox>
  </BFormCheckboxGroup>
</template>
