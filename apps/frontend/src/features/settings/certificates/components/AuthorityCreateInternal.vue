<script setup lang="ts">
import TextField from '@/features/app/components/form/TextField.vue'
import SectionCard from '@/features/app/components/SectionCard.vue'
import { useFieldText } from '@/features/app/composables/useFieldText'
import type { RecordFormHandle } from '@/features/app/composables/useRecordForm'
import type { newAuthorityModel } from '../models'
import { useAuthoritiesStore } from '../stores/authorities'
import KeyFields from './KeyFields.vue'
import SigningFields from './SigningFields.vue'
import SubjectFields from './SubjectFields.vue'
import { useIssuerPrefill } from './useIssuerPrefill'

/**
 * The cards of "Create an internal Certificate Authority": the firewall makes
 * the key and the certificate. With an issuer chosen, the authority is an
 * intermediate one. Goes below the card with the method and the description.
 */
const props = defineProps<{ form: RecordFormHandle<typeof newAuthorityModel> }>()

const text = useFieldText('settings.certificates.authorities')
const { issuerSubject } = useAuthoritiesStore()
useIssuerPrefill(props.form, issuerSubject)
</script>

<template>
  <SectionCard :title="text.section('key')">
    <KeyFields :form="form" />
    <SigningFields :form="form" />
  </SectionCard>
  <SectionCard :title="text.section('general')">
    <SubjectFields :form="form" />
    <TextField v-bind="form.text('ocsp_uri')" />
  </SectionCard>
</template>
