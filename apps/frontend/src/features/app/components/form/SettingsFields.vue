<script setup lang="ts">
import ModelFields from './ModelFields.vue'
import type { CustomFieldProps } from './customField'
import { useSettingsLayout } from './settingsLayout'

/**
 * Fields of the `SettingsForm` around, by key: here, in this order. The
 * template of a settings tab is its layout; advanced fields go in a `SettingsPanel`.
 */
const props = defineProps<{ keys: readonly string[] }>()
defineSlots<{
  /** The control of a `custom` field, as `ModelFields` has it. */
  custom?(props: CustomFieldProps): unknown
}>()

const { form, model, fields } = useSettingsLayout(() => props.keys)
</script>

<template>
  <ModelFields
    :fields="fields"
    :values="form.values"
    :options="form.options"
    :errors="form.errors"
    :required="form.required"
    :valid="form.valid"
    :hidden="form.hidden"
    :id-prefix="form.idPrefix"
    :text-base="model.textBase"
    @update="(key, value) => (form.values[key] = value)"
  >
    <template #custom="custom">
      <slot
        name="custom"
        v-bind="custom"
      />
    </template>
  </ModelFields>
</template>
