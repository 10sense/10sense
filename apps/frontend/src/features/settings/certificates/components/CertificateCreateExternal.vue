<script setup lang="ts">
import SectionCard from '@/features/app/components/SectionCard.vue'
import { useFieldText } from '@/features/app/composables/useFieldText'
import type { RecordFormHandle } from '@/features/app/composables/useRecordForm'
import type { newCertificateModel } from '../models'
import AltNameFields from './AltNameFields.vue'
import KeyFields from './KeyFields.vue'
import SubjectFields from './SubjectFields.vue'

/**
 * The cards of "Create a Certificate Signing Request": the firewall makes the
 * key, which stays on it, and a request that someone else signs. Who signs and
 * for how long are not the request's to say. Goes below the card with the method
 * and the description.
 */
defineProps<{ form: RecordFormHandle<typeof newCertificateModel> }>()

const text = useFieldText('settings.certificates.certificates')
</script>

<template>
  <SectionCard :title="text.section('key')">
    <KeyFields :form="form" />
  </SectionCard>
  <SectionCard :title="text.section('general')">
    <SubjectFields :form="form" />
  </SectionCard>
  <SectionCard :title="text.section('alt_names')">
    <AltNameFields :form="form" />
  </SectionCard>
</template>
