<script setup lang="ts">
import SelectField from '@/features/app/components/form/SelectField.vue'
import TextAreaField from '@/features/app/components/form/TextAreaField.vue'
import SectionCard from '@/features/app/components/SectionCard.vue'
import { useFieldText } from '@/features/app/composables/useFieldText'
import type { RecordFormHandle } from '@/features/app/composables/useRecordForm'
import type { newCertificateModel } from '../models'
import AltNameFields from './AltNameFields.vue'
import SigningFields from './SigningFields.vue'

/**
 * The cards of "Sign a Certificate Signing Request": an authority of the
 * firewall signs a request that is pasted. The subject is the request's, and
 * the key type does not matter to a signature, so neither is asked. Goes below
 * the card with the method and the description.
 */
defineProps<{ form: RecordFormHandle<typeof newCertificateModel> }>()

const text = useFieldText('settings.certificates.certificates')
</script>

<template>
  <SectionCard :title="text.section('key')">
    <SelectField v-bind="form.select('cert_type')" />
    <SelectField v-bind="form.select('digest')" />
    <!-- A request cannot be signed by nobody: upstream answers "missing CA key". -->
    <SigningFields
      :form="form"
      signed
    />
  </SectionCard>
  <SectionCard :title="text.section('csr')">
    <TextAreaField
      v-bind="form.text('csr_payload')"
      monospace
      :rows="8"
    />
  </SectionCard>
  <SectionCard :title="text.section('alt_names')">
    <AltNameFields :form="form" />
  </SectionCard>
</template>
