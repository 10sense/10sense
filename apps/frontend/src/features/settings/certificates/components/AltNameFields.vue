<script setup lang="ts">
import TextAreaField from '@/features/app/components/form/TextAreaField.vue'
import type { TextBinding } from '@/features/app/components/form/fieldBinding'

/**
 * The alternative names of a certificate to create, a line each: put them in a
 * `SectionCard`. Renders a fragment.
 */
defineProps<{
  form: {
    text(key: 'altnames_dns' | 'altnames_ip' | 'altnames_uri' | 'altnames_email'): TextBinding
  }
}>()
</script>

<template>
  <TextAreaField v-bind="form.text('altnames_dns')" />
  <TextAreaField v-bind="form.text('altnames_ip')" />
  <TextAreaField v-bind="form.text('altnames_uri')" />
  <TextAreaField v-bind="form.text('altnames_email')" />
</template>
