<script setup lang="ts">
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
 * The cards of "Create an OCSP signing certificate": the firewall makes the key
 * and a certificate for signing OCSP answers. Like an internal authority, but
 * with no OCSP address of its own. Goes below the card with the method and the
 * description.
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
  </SectionCard>
</template>
