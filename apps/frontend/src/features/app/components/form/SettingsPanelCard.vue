<script setup lang="ts">
import { computed } from 'vue'
import SettingsCard from '../SettingsCard.vue'
import SettingsFields from './SettingsFields.vue'
import type { CustomFieldProps } from './customField'
import { useSettingsPanel } from './settingsLayout'

/** A card of only advanced fields: its title opens and closes it. */
const props = defineProps<{
  keys: readonly string[]
  title: string
  /** A sentence above the fields. */
  description?: string
}>()
defineSlots<{
  /** The control of a `custom` field, as `ModelFields` has it. */
  custom?(props: CustomFieldProps): unknown
}>()

const panel = useSettingsPanel(() => props.keys)
const state = computed(() => ({
  attention: panel.value.attention,
  customized: panel.value.customized,
}))
</script>

<template>
  <SettingsCard
    v-if="panel.shown"
    collapsible
    v-bind="state"
    :title="title"
    :description="description"
  >
    <SettingsFields :keys="keys">
      <template #custom="custom">
        <slot
          name="custom"
          v-bind="custom"
        />
      </template>
    </SettingsFields>
  </SettingsCard>
</template>
