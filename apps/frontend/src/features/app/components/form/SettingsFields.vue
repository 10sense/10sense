<script setup lang="ts">
import ModelFields from './ModelFields.vue'
import { useSettingsLayout } from './settingsLayout'

/**
 * Fields of the `SettingsForm` around, by key: here, in this order. The
 * template of a settings tab is its layout; advanced fields go in a `SettingsPanel`.
 */
const props = defineProps<{ keys: readonly string[] }>()

const { form, model, fields, hidden } = useSettingsLayout(() => props.keys)
</script>

<template>
  <ModelFields
    :fields="fields"
    :values="form.values"
    :options="form.options"
    :errors="form.errors"
    :required="form.required"
    :valid="form.valid"
    :hidden="hidden"
    :id-prefix="form.idPrefix"
    :text-base="model.textBase"
    @update="(key, value) => (form.values[key] = value)"
  />
</template>
