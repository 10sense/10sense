<script setup lang="ts">
import { computed } from 'vue'
import AdvancedFields from './AdvancedFields.vue'
import SettingsFields from './SettingsFields.vue'
import { countCustomized } from './countCustomized'
import { useSettingsLayout } from './settingsLayout'
import { needsAttention, shownFields } from './shownFields'

/** `SettingsFields` in a panel that opens and closes (`AdvancedFields`), anywhere in a card. */
const props = defineProps<{
  keys: readonly string[]
  /** "Advanced" by default. */
  title?: string
}>()

const { form, model, fields, hidden } = useSettingsLayout(() => props.keys)
const shown = computed(() =>
  shownFields(fields.value, { values: form.values, errors: form.errors, hidden: hidden.value })
)
const attention = computed(() =>
  needsAttention(
    shown.value.map((field) => field.key),
    form
  )
)
const customized = computed(() =>
  model.defaults ? countCustomized(shown.value, form.values, model.defaults) : 0
)
</script>

<template>
  <AdvancedFields
    :shown="shown.length > 0"
    :attention="attention"
    :customized="customized"
    :title="title"
  >
    <SettingsFields :keys="keys" />
  </AdvancedFields>
</template>
