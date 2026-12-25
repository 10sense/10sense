<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import SelectField from '@/features/app/components/form/SelectField.vue'
import TextField from '@/features/app/components/form/TextField.vue'
import type { TextBinding } from '@/features/app/components/form/fieldBinding'
import type { LinkAddresses } from '../linkAddresses'

/**
 * A tunnel's local address (LinkAddressField): one of the firewall's
 * interfaces or virtual IPs, or, under "Manual address", one typed in, as
 * upstream's `net_selector` replaces the input with a select.
 */
const props = defineProps<
  Omit<TextBinding, 'modelValue' | 'onUpdate:modelValue'> & { addresses: LinkAddresses | null }
>()
const address = defineModel<string>({ required: true })

/** Stands for a typed address in the select; no key of the firewall's looks like it. */
const MANUAL = ' manual'

const known = (value: string) =>
  props.addresses?.options.some((option) => option.value === value) ?? false
/** Typed: an address the options don't have, or "Manual address" chosen. */
const manual = ref(false)
watch(
  () => [address.value, props.addresses] as const,
  ([value]) => {
    if (value !== '' && props.addresses) manual.value = !known(value)
  },
  { immediate: true }
)

const options = computed(() => [
  { value: MANUAL, label: props.addresses?.manualLabel ?? '' },
  ...(props.addresses?.options ?? []),
])
const selected = computed(() => (manual.value ? MANUAL : address.value))

function choose(choice: string) {
  manual.value = choice === MANUAL
  address.value = manual.value ? '' : choice
}
</script>

<template>
  <SelectField
    :id="id"
    :model-value="selected"
    :label="label"
    :help="help"
    :options="options"
    :required="required"
    :valid="valid && !manual"
    :error="manual ? undefined : error"
    @update:model-value="choose"
  />
  <TextField
    v-if="manual"
    :id="`${id}-manual`"
    v-model="address"
    :label="addresses?.manualLabel ?? ''"
    :required="required"
    :valid="valid"
    :error="error"
  />
</template>
