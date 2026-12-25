<script setup lang="ts">
import { computed } from 'vue'
import SelectField from '@/features/app/components/form/SelectField.vue'
import TextField from '@/features/app/components/form/TextField.vue'
import type { SelectBinding, TextBinding } from '@/features/app/components/form/fieldBinding'

/**
 * The fields that say who signs and for how long: put them in a `FormCard`,
 * after `KeyFields` where there is a key. Pair them with `useIssuerPrefill`,
 * which acts when the issuer changes. Renders a fragment.
 */
const props = defineProps<{
  form: { select(key: 'caref'): SelectBinding; text(key: 'lifetime'): TextBinding }
  /** Only an authority can sign: no "self-signed" among the issuers. */
  signed?: boolean
}>()

const issuer = computed(() => {
  const binding = props.form.select('caref')
  return props.signed
    ? { ...binding, options: binding.options.filter(({ value }) => value !== '') }
    : binding
})
</script>

<template>
  <SelectField v-bind="issuer" />
  <TextField
    v-bind="form.text('lifetime')"
    inputmode="numeric"
  />
</template>
