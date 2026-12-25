<script setup lang="ts">
import AdvancedFields from './AdvancedFields.vue'
import SettingsFields from './SettingsFields.vue'
import type { CustomFieldProps } from './customField'
import { useSettingsPanel } from './settingsLayout'

/** `SettingsFields` in a panel that opens and closes (`AdvancedFields`), anywhere in a card. */
const props = defineProps<{
  keys: readonly string[]
  /** "Advanced" by default. */
  title?: string
}>()
defineSlots<{
  /** The control of a `custom` field, as `ModelFields` has it. */
  custom?(props: CustomFieldProps): unknown
}>()

const panel = useSettingsPanel(() => props.keys)
</script>

<template>
  <AdvancedFields
    v-bind="panel"
    :title="title"
  >
    <SettingsFields :keys="keys">
      <template #custom="custom">
        <slot
          name="custom"
          v-bind="custom"
        />
      </template>
    </SettingsFields>
  </AdvancedFields>
</template>
