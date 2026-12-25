<script setup lang="ts">
import SelectField from '@/features/app/components/form/SelectField.vue'
import TextField from '@/features/app/components/form/TextField.vue'
import type { SelectBinding, TextBinding } from '@/features/app/components/form/fieldBinding'

/**
 * The fields of a subject, to create an authority or a certificate: put them in
 * a `SectionCard`. Shared by the create drawers of both.
 */
defineProps<{
  form: {
    select(key: 'country'): SelectBinding
    text(
      key: 'state' | 'city' | 'organization' | 'organizationalunit' | 'email' | 'commonname'
    ): TextBinding
  }
}>()
</script>

<template>
  <SelectField v-bind="form.select('country')" />
  <TextField v-bind="form.text('state')" />
  <TextField v-bind="form.text('city')" />
  <TextField v-bind="form.text('organization')" />
  <TextField v-bind="form.text('organizationalunit')" />
  <TextField v-bind="form.text('email')" />
  <TextField v-bind="form.text('commonname')" />
</template>
