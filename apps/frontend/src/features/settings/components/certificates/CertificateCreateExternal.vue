<script setup lang="ts">
import { useFieldText } from '@/features/app/composables/useFieldText'
import SettingsCard from '@/features/app/components/SettingsCard.vue'
import type { CertificateNewForm } from '../../stores/certificates/certificateWire'
import type { CertificateNewDetail } from '../../stores/certificates/certificates'
import AltNameFields from './AltNameFields.vue'
import KeyFields from './KeyFields.vue'
import SubjectFields from './SubjectFields.vue'

/**
 * The cards of "Create a Certificate Signing Request": the firewall makes the
 * key, which stays on it, and a request that someone else signs. Who signs and
 * for how long are not the request's to say. Goes below the card with the method
 * and the description.
 */
defineProps<{
  options: CertificateNewDetail['options']
  errors: Record<string, string>
}>()
const draft = defineModel<CertificateNewForm>({ required: true })

const textBase = 'settings.certificates.certificates' as const
const text = useFieldText(textBase)
</script>

<template>
  <SettingsCard :title="text.section('key')">
    <KeyFields
      v-model="draft"
      id-prefix="certificate"
      :text-base="textBase"
      :key-types="options.key_type"
      :digests="options.digest"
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
