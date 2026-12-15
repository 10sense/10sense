<script setup lang="ts">
import { computed } from 'vue'
import SelectField from '@/features/app/components/form/SelectField.vue'
import TextAreaField from '@/features/app/components/form/TextAreaField.vue'
import { useFieldText } from '@/features/app/composables/useFieldText'
import SettingsCard from '@/features/app/components/SettingsCard.vue'
import type { CertificateNewForm } from '../../stores/certificates/certificateWire'
import type { CertificateNewDetail } from '../../stores/certificates/certificates'
import AltNameFields from './AltNameFields.vue'
import SigningFields from './SigningFields.vue'

/**
 * The cards of "Sign a Certificate Signing Request": an authority of the
 * firewall signs a request that is pasted. The subject is the request's, and
 * the key type does not matter to a signature, so neither is asked. Goes below
 * the card with the method and the description.
 */
const props = defineProps<{
  options: CertificateNewDetail['options']
  errors: Record<string, string>
}>()
const draft = defineModel<CertificateNewForm>({ required: true })

const textBase = 'settings.certificates.certificates' as const
const text = useFieldText(textBase)

// A request cannot be signed by nobody: upstream answers "missing CA key".
const issuers = computed(() => props.options.caref.filter(({ value }) => value !== ''))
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
      id="certificate-digest"
      v-model="draft.digest"
      :label="text.label('digest')"
      :options="options.digest"
      :error="errors.digest"
    />
    <SigningFields
      v-model="draft"
      id-prefix="certificate"
      :text-base="textBase"
      :issuers="issuers"
      :errors="errors"
    />
  </SettingsCard>
  <SettingsCard :title="text.section('csr')">
    <TextAreaField
      id="certificate-csr_payload"
      v-model="draft.csr_payload"
      monospace
      :rows="8"
      :label="text.label('csr_payload')"
      :error="errors.csr_payload"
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
