<script setup lang="ts">
import SelectField from '@/features/app/components/form/SelectField.vue'
import TextField from '@/features/app/components/form/TextField.vue'
import { useFieldText } from '@/features/app/composables/useFieldText'
import SettingsCard from '@/features/app/components/SettingsCard.vue'
import type { CertificateNewForm } from '../../stores/certificates/certificateWire'
import {
  useCertificatesStore,
  type CertificateNewDetail,
} from '../../stores/certificates/certificates'
import AltNameFields from './AltNameFields.vue'
import KeyFields from './KeyFields.vue'
import SigningFields from './SigningFields.vue'
import SubjectFields from './SubjectFields.vue'
import { useIssuerPrefill } from './useIssuerPrefill'

/**
 * The cards of "Create an internal Certificate": the firewall makes the key and
 * the certificate, signed by an authority or by itself. The key stays on the
 * firewall, or is downloaded once and not kept. Goes below the card with the
 * method and the description.
 */
const props = defineProps<{
  options: CertificateNewDetail['options']
  errors: Record<string, string>
}>()
const draft = defineModel<CertificateNewForm>({ required: true })

const textBase = 'settings.certificates.certificates' as const
const text = useFieldText(textBase)
const { issuerSubject } = useCertificatesStore()
useIssuerPrefill({
  form: draft,
  fetch: issuerSubject,
  countries: () => props.options.country,
})
</script>

<template>
  <SettingsCard :title="text.section('key')">
    <SelectField
      id="certificate-cert_type"
      v-model="draft.cert_type"
      :label="text.label('cert_type')"
      :options="options.cert_type"
      :error="errors.cert_type"
    />
    <SelectField
      id="certificate-private_key_location"
      v-model="draft.private_key_location"
      :label="text.label('private_key_location')"
      :options="options.private_key_location"
      :error="errors.private_key_location"
    />
    <KeyFields
      v-model="draft"
      id-prefix="certificate"
      :text-base="textBase"
      :key-types="options.key_type"
      :digests="options.digest"
      :errors="errors"
    />
    <SigningFields
      v-model="draft"
      id-prefix="certificate"
      :text-base="textBase"
      :issuers="options.caref"
      :errors="errors"
    />
  </SettingsCard>
  <SettingsCard :title="text.section('general')">
    <SubjectFields
      v-model="draft"
      id-prefix="certificate"
      :text-base="textBase"
      :countries="options.country"
      :errors="errors"
    />
    <TextField
      id="certificate-ocsp_uri"
      v-model="draft.ocsp_uri"
      :label="text.label('ocsp_uri')"
      :error="errors.ocsp_uri"
    />
  </SettingsCard>
  <SettingsCard :title="text.section('alt_names')">
    <AltNameFields
      v-model="draft"
      id-prefix="certificate"
      :text-base="textBase"
      :errors="errors"
    />
  </SettingsCard>
</template>
