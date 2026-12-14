<script setup lang="ts">
import SelectField from '@/features/app/components/form/SelectField.vue'
import TextField from '@/features/app/components/form/TextField.vue'
import { useFieldText } from '@/features/app/composables/useFieldText'
import type { Option } from '@shared/zod/common.dto'
import type { SigningForm, TextBase } from '../../stores/certificates/subject'

/**
 * The fields that say who signs and for how long: put them in a `SettingsCard`,
 * after `KeyFields` where there is a key. Pair them with `useIssuerPrefill`,
 * which acts when the issuer changes. Renders a fragment.
 *
 * Their texts are `<textBase>.fields.<field>.label` of the drawer's own
 * catalog section.
 */
const props = defineProps<{
  /** Ids are `<idPrefix>-<field>`. */
  idPrefix: string
  textBase: TextBase
  /** The authorities that can sign, with the choice of none ("self-signed"). */
  issuers: Option[]
  /** Messages by field name. */
  errors: Record<string, string>
}>()
/** The form that holds the signing fields; they are edited in place. */
const form = defineModel<SigningForm>({ required: true })

// The base never changes.
const text = useFieldText(props.textBase)
</script>

<template>
  <SelectField
    :id="`${idPrefix}-caref`"
    v-model="form.caref"
    :label="text.label('caref')"
    :options="issuers"
    :error="errors.caref"
  />
  <TextField
    :id="`${idPrefix}-lifetime`"
    v-model="form.lifetime"
    inputmode="numeric"
    :label="text.label('lifetime')"
    :error="errors.lifetime"
  />
</template>
