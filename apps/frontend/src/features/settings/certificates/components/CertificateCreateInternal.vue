<script setup lang="ts">
import SelectField from '@/features/app/components/form/SelectField.vue'
import TextField from '@/features/app/components/form/TextField.vue'
import SectionCard from '@/features/app/components/SectionCard.vue'
import { useFieldText } from '@/features/app/composables/useFieldText'
import type { RecordFormHandle } from '@/features/app/composables/useRecordForm'
import type { newCertificateModel } from '../models'
import { useCertificatesStore } from '../stores/certificates'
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
const props = defineProps<{ form: RecordFormHandle<typeof newCertificateModel> }>()

const text = useFieldText('settings.certificates.certificates')
const { issuerSubject } = useCertificatesStore()
useIssuerPrefill(props.form, issuerSubject)
</script>

<template>
  <SectionCard :title="text.section('key')">
    <SelectField v-bind="form.select('cert_type')" />
    <SelectField v-bind="form.select('private_key_location')" />
    <KeyFields :form="form" />
    <SigningFields :form="form" />
  </SectionCard>
  <SectionCard :title="text.section('general')">
    <SubjectFields :form="form" />
    <TextField v-bind="form.text('ocsp_uri')" />
  </SectionCard>
  <SectionCard :title="text.section('alt_names')">
    <AltNameFields :form="form" />
  </SectionCard>
</template>
