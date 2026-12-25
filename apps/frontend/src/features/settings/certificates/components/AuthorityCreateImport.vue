<script setup lang="ts">
import TextAreaField from '@/features/app/components/form/TextAreaField.vue'
import SectionCard from '@/features/app/components/SectionCard.vue'
import { useFieldText } from '@/features/app/composables/useFieldText'
import type { RecordFormHandle } from '@/features/app/composables/useRecordForm'
import type { newAuthorityModel } from '../models'

/**
 * The card of "Import an existing Certificate Authority": the certificate, and
 * its private key if the firewall is to sign with it. Goes below the card with
 * the method and the description.
 *
 * The key is pasted into the draft and goes to the firewall with a save, never
 * to the live check. The store keeps nothing of it, it is shown nowhere, and
 * the browser is told not to fill the field in. `useFieldErrors` keeps a copy of
 * the draft as last submitted until the next submit or the drawer closes.
 */
defineProps<{ form: RecordFormHandle<typeof newAuthorityModel> }>()

const text = useFieldText('settings.certificates.authorities')
</script>

<template>
  <SectionCard :title="text.section('import')">
    <TextAreaField
      v-bind="form.text('crt_payload')"
      monospace
      :rows="8"
    />
    <TextAreaField
      v-bind="form.text('prv_payload')"
      monospace
      :rows="8"
    />
  </SectionCard>
</template>
