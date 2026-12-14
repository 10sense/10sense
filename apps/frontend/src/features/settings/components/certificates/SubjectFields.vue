<script setup lang="ts">
import SelectField from '@/features/app/components/form/SelectField.vue'
import TextField from '@/features/app/components/form/TextField.vue'
import { useFieldText } from '@/features/app/composables/useFieldText'
import type { Option } from '@shared/zod/common.dto'
import type { SubjectForm, TextBase } from '../../stores/certificates/subject'

/**
 * The fields of a subject, to create an authority or a certificate: put them in
 * a `SettingsCard`. Shared by the create drawers of both.
 *
 * Their texts are `<textBase>.fields.<field>.label` of the drawer's own
 * catalog section: no label is shared between forms.
 */
const props = defineProps<{
  /** Ids are `<idPrefix>-<field>`. */
  idPrefix: string
  /** Catalog base of the drawer, e.g. `settings.certificates.authorities`. */
  textBase: TextBase
  countries: Option[]
  /** Messages by field name. */
  errors: Record<string, string>
}>()
/** The form that holds the subject; its fields are edited in place. */
const form = defineModel<SubjectForm>({ required: true })

// The base never changes.
const text = useFieldText(props.textBase)
</script>

<template>
  <SelectField
    :id="`${idPrefix}-country`"
    v-model="form.country"
    :label="text.label('country')"
    :options="countries"
    :error="errors.country"
  />
  <TextField
    :id="`${idPrefix}-state`"
    v-model="form.state"
    :label="text.label('state')"
    :error="errors.state"
  />
  <TextField
    :id="`${idPrefix}-city`"
    v-model="form.city"
    :label="text.label('city')"
    :error="errors.city"
  />
  <TextField
    :id="`${idPrefix}-organization`"
    v-model="form.organization"
    :label="text.label('organization')"
    :error="errors.organization"
  />
  <TextField
    :id="`${idPrefix}-organizationalunit`"
    v-model="form.organizationalunit"
    :label="text.label('organizationalunit')"
    :error="errors.organizationalunit"
  />
  <TextField
    :id="`${idPrefix}-email`"
    v-model="form.email"
    :label="text.label('email')"
    :error="errors.email"
  />
  <TextField
    :id="`${idPrefix}-commonname`"
    v-model="form.commonname"
    :label="text.label('commonname')"
    :error="errors.commonname"
  />
</template>
