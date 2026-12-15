<script setup lang="ts">
import TextField from '@/features/app/components/form/TextField.vue'
import { useFieldText } from '@/features/app/composables/useFieldText'
import SettingsCard from '@/features/app/components/SettingsCard.vue'
import { useAuthoritiesStore, type AuthorityNewDetail } from '../../stores/certificates/authorities'
import KeyFields from './KeyFields.vue'
import SigningFields from './SigningFields.vue'
import SubjectFields from './SubjectFields.vue'
import { useIssuerPrefill } from './useIssuerPrefill'
import type { AuthorityNewForm } from '../../stores/certificates/authorities'

/**
 * The cards of "Create an internal Certificate Authority": the firewall makes
 * the key and the certificate. With an issuer chosen, the authority is an
 * intermediate one. Goes below the card with the method and the description.
 */
const props = defineProps<{
  options: AuthorityNewDetail['options']
  errors: Record<string, string>
}>()
const draft = defineModel<AuthorityNewForm>({ required: true })

const textBase = 'settings.certificates.authorities' as const
const text = useFieldText(textBase)
const { issuerSubject } = useAuthoritiesStore()
useIssuerPrefill({
  form: draft,
  fetch: issuerSubject,
  countries: () => props.options.country,
})
</script>

<template>
  <SettingsCard :title="text.section('key')">
    <KeyFields
      v-model="draft"
      id-prefix="authority"
      :text-base="textBase"
      :key-types="options.key_type"
      :digests="options.digest"
      :errors="errors"
    />
    <SigningFields
      v-model="draft"
      id-prefix="authority"
      :text-base="textBase"
      :issuers="options.caref"
      :errors="errors"
    />
  </SettingsCard>
  <SettingsCard :title="text.section('general')">
    <SubjectFields
      v-model="draft"
      id-prefix="authority"
      :text-base="textBase"
      :countries="options.country"
      :errors="errors"
    />
    <TextField
      id="authority-ocsp_uri"
      v-model="draft.ocsp_uri"
      :label="text.label('ocsp_uri')"
      :error="errors.ocsp_uri"
    />
  </SettingsCard>
</template>
