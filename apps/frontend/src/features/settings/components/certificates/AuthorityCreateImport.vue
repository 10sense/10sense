<script setup lang="ts">
import TextAreaField from '@/features/app/components/form/TextAreaField.vue'
import { useFieldText } from '@/features/app/composables/useFieldText'
import SettingsCard from '@/features/app/components/SettingsCard.vue'
import type { AuthorityNewForm } from '../../stores/certificates/authorities'

/**
 * The card of "Import an existing Certificate Authority": the certificate, and
 * its private key if the firewall is to sign with it. Goes below the card with
 * the method and the description.
 *
 * The key is pasted into the draft and goes to the firewall with it. The store
 * keeps nothing of it, it is shown nowhere, and the browser is told not to fill
 * the field in. `useFieldErrors` keeps a copy of the draft as last submitted until
 * the next submit or the drawer closes.
 */
defineProps<{ errors: Record<string, string> }>()
const draft = defineModel<AuthorityNewForm>({ required: true })

const text = useFieldText('settings.certificates.authorities')
</script>

<template>
  <SettingsCard :title="text.section('import')">
    <TextAreaField
      id="authority-crt_payload"
      v-model="draft.crt_payload"
      monospace
      :rows="8"
      :label="text.label('crt_payload')"
      :error="errors.crt_payload"
    />
    <TextAreaField
      id="authority-prv_payload"
      v-model="draft.prv_payload"
      monospace
      :rows="8"
      :label="text.label('prv_payload')"
      :error="errors.prv_payload"
    />
  </SettingsCard>
</template>
