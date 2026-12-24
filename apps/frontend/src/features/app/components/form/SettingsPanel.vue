<script setup lang="ts">
import AdvancedFields from './AdvancedFields.vue'
import SettingsFields from './SettingsFields.vue'
import { useSettingsPanel } from './settingsLayout'

/** `SettingsFields` in a panel that opens and closes (`AdvancedFields`), anywhere in a card. */
const props = defineProps<{
  keys: readonly string[]
  /** "Advanced" by default. */
  title?: string
}>()

const panel = useSettingsPanel(() => props.keys)
</script>

<template>
  <AdvancedFields
    v-bind="panel"
    :title="title"
  >
    <SettingsFields :keys="keys" />
  </AdvancedFields>
</template>
