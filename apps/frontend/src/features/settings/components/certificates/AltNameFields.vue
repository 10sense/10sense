<script setup lang="ts">
import TextAreaField from '@/features/app/components/form/TextAreaField.vue'
import { useFieldText } from '@/features/app/composables/useFieldText'
import type { AltNamesForm } from '../../stores/certificates/certificateWire'
import type { TextBase } from '../../stores/certificates/subject'

/**
 * The alternative names of a certificate to create, a line each: put them in a
 * `SettingsCard`. Renders a fragment.
 *
 * Their texts are `<textBase>.fields.<field>.label` of the drawer's own
 * catalog section.
 */
const props = defineProps<{
  /** Ids are `<idPrefix>-<field>`. */
  idPrefix: string
  textBase: TextBase
  /** Messages by field name. */
  errors: Record<string, string>
}>()
/** The form that holds the names; they are edited in place. */
const form = defineModel<AltNamesForm>({ required: true })

// The base never changes.
const text = useFieldText(props.textBase)
</script>

<template>
  <TextAreaField
    :id="`${idPrefix}-altnames_dns`"
    v-model="form.altnames_dns"
    :label="text.label('altnames_dns')"
    :error="errors.altnames_dns"
  />
  <TextAreaField
    :id="`${idPrefix}-altnames_ip`"
    v-model="form.altnames_ip"
    :label="text.label('altnames_ip')"
    :error="errors.altnames_ip"
  />
  <TextAreaField
    :id="`${idPrefix}-altnames_uri`"
    v-model="form.altnames_uri"
    :label="text.label('altnames_uri')"
    :error="errors.altnames_uri"
  />
  <TextAreaField
    :id="`${idPrefix}-altnames_email`"
    v-model="form.altnames_email"
    :label="text.label('altnames_email')"
    :error="errors.altnames_email"
  />
</template>
