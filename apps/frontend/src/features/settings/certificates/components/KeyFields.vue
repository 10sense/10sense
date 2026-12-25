<script setup lang="ts">
import SelectField from '@/features/app/components/form/SelectField.vue'
import type { SelectBinding } from '@/features/app/components/form/fieldBinding'

/**
 * The fields that say what key the firewall makes: put them in a
 * `SectionCard`. Who signs is `SigningFields`, so that a form that signs
 * nothing, or makes no key, uses one of them. Renders a fragment: a caller's own
 * fields go above or below.
 */
defineProps<{ form: { select(key: 'key_type' | 'digest'): SelectBinding } }>()
</script>

<template>
  <SelectField v-bind="form.select('key_type')" />
  <SelectField v-bind="form.select('digest')" />
</template>
