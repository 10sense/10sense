<script setup lang="ts">
import SelectField from '@/features/app/components/form/SelectField.vue'
import { useFieldText } from '@/features/app/composables/useFieldText'
import type { Option } from '@shared/zod/common.dto'
import type { KeyForm, TextBase } from '../../stores/certificates/subject'

/**
 * The fields that say what key the firewall makes: put them in a
 * `SettingsCard`. Who signs is `SigningFields`, so that a form that signs
 * nothing, or makes no key, uses one of them. Renders a fragment: a caller's own
 * fields go above or below.
 *
 * Their texts are `<textBase>.fields.<field>.label` of the drawer's own
 * catalog section.
 */
const props = defineProps<{
  /** Ids are `<idPrefix>-<field>`. */
  idPrefix: string
  textBase: TextBase
  keyTypes: Option[]
  digests: Option[]
  /** Messages by field name. */
  errors: Record<string, string>
}>()
/** The form that holds the key's fields; they are edited in place. */
const form = defineModel<KeyForm>({ required: true })

// The base never changes.
const text = useFieldText(props.textBase)
</script>

<template>
  <SelectField
    :id="`${idPrefix}-key_type`"
    v-model="form.key_type"
    :label="text.label('key_type')"
    :options="keyTypes"
    :error="errors.key_type"
  />
  <SelectField
    :id="`${idPrefix}-digest`"
    v-model="form.digest"
    :label="text.label('digest')"
    :options="digests"
    :error="errors.digest"
  />
</template>
