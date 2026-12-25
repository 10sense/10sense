<script setup lang="ts">
import ModelFields from './ModelFields.vue'
import type { CustomFieldProps } from './customField'
import { useSettingsLayout } from './settingsLayout'

/**
 * Fields of the form around, by key: here, in this order. The form is a
 * `SettingsForm` with a `model`, or a drawer on `useModelForm`. The template
 * is the layout; advanced fields go in a `SettingsPanel`.
 */
const props = defineProps<{ keys: readonly string[] }>()
defineSlots<{
  /** The control of a `custom` field, as `ModelFields` has it. */
  custom?(props: CustomFieldProps): unknown
}>()

const { form, fields } = useSettingsLayout(() => props.keys)
</script>

<template>
  <ModelFields
    :fields="fields"
    :values="form().values"
    :options="form().options"
    :errors="form().errors"
    :required="form().required"
    :valid="form().valid"
    :hidden="form().hidden"
    :id-prefix="form().idPrefix"
    :text-base="form().textBase"
    @update="(key, value) => form().update(key, value)"
  >
    <template #custom="custom">
      <slot
        name="custom"
        v-bind="custom"
      />
    </template>
  </ModelFields>
</template>
