<script setup lang="ts">
import FormCard from '@/features/app/components/record/FormCard.vue'
import { useFieldText } from '@/features/app/composables/useFieldText'
import type { ModelFormHandle } from '@/features/app/composables/useModelForm'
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
defineProps<{ form: ModelFormHandle<typeof newCertificateModel> }>()

const text = useFieldText('settings.certificates.certificates')
</script>

<template>
  <FormCard :title="text.section('key')">
    <KeyFields :form="form" />
  </FormCard>
  <FormCard :title="text.section('general')">
    <SubjectFields :form="form" />
  </FormCard>
  <FormCard :title="text.section('alt_names')">
    <AltNameFields :form="form" />
  </FormCard>
</template>
