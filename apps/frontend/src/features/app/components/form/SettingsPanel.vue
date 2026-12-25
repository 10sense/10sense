<script setup lang="ts">
import AdvancedPanel from './AdvancedPanel.vue'
import SettingsFields from './SettingsFields.vue'
import type { CustomFieldProps } from './customField'
import { useSettingsPanel } from './settingsLayout'

/** `SettingsFields` in a panel that opens and closes (`AdvancedPanel`), anywhere in a card. */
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
  <AdvancedPanel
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
  </AdvancedPanel>
</template>
