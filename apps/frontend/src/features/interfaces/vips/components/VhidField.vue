<script setup lang="ts">
import { ref } from 'vue'
import { BButton } from 'bootstrap-vue-next'
import TextField from '@/features/app/components/form/TextField.vue'
import type { TextBinding } from '@/features/app/composables/useRecordForm'

/**
 * The VHID group of a virtual IP. A CARP address offers the first VHID no
 * address uses, as upstream's button beside the field; an IP alias joins the
 * group of an existing CARP address, so it has no such button.
 */
const props = defineProps<
  Omit<TextBinding, 'modelValue' | 'onUpdate:modelValue'> & {
    /** A CARP address, which may take an unused VHID. */
    carp: boolean
    /** The first unused VHID, or null when every VHID is taken. */
    unused: () => Promise<string | null>
  }
>()
const vhid = defineModel<string>({ required: true })
const looking = ref(false)
/** Every VHID is taken. */
const none = ref(false)

async function pick() {
  looking.value = true
  try {
    const unused = await props.unused()
    none.value = unused === null
    if (unused !== null) vhid.value = unused
  } finally {
    looking.value = false
  }
}
</script>

<template>
  <TextField
    :id="id"
    v-model="vhid"
    inputmode="numeric"
    :label="label"
    :help="help"
    :placeholder="placeholder"
    :required="required"
    :valid="valid"
    :error="error ?? (none ? $t('interfaces.vips.addresses.vhid_none') : undefined)"
  >
    <template
      v-if="carp"
      #append
    >
      <BButton
        variant="outline-secondary"
        :disabled="looking"
        @click="pick"
      >
        {{ $t('interfaces.vips.addresses.vhid_unused') }}
      </BButton>
    </template>
  </TextField>
</template>
