<script setup lang="ts">
import { useTranslation } from 'i18next-vue'
import { useFieldText } from '@/features/app/composables/useFieldText'
import ConfirmingButton from '@/features/app/components/ConfirmingButton.vue'
import ActionError from '@/features/app/components/ActionError.vue'
import SettingsCard from '@/features/app/components/SettingsCard.vue'
import type { ReissueOffer } from '../../stores/certificates/certificateWire'
import { useCertificatesStore } from '../../stores/certificates/certificates'

/**
 * The card that reissues a certificate: a new one with the same subject, names
 * and key replaces it. Confirmed, as it replaces what services may be using.
 * Offered only when upstream can do it; otherwise the card says why not.
 *
 * `run` is how the drawer closes afterwards: what it shows is then out of date.
 */
const props = defineProps<{
  id: string
  /** The certificate's name, for the messages. */
  name: string
  offer: ReissueOffer
  run: (action: () => Promise<boolean>) => Promise<void>
}>()

const text = useFieldText('settings.certificates.certificates')
const { t } = useTranslation()
const { reissue } = useCertificatesStore()

function start() {
  if (!props.offer.available) return
  const { wire } = props.offer
  void props.run(() => reissue.run(props.id, props.name, wire))
}
</script>

<template>
  <SettingsCard
    :title="text.section('reissue')"
    :description="$t('settings.certificates.certificates.reissue.description')"
  >
    <template #notice>
      <ActionError :action="reissue" />
    </template>
    <template #actions>
      <ConfirmingButton
        variant="outline-secondary"
        size="sm"
        :title="$t('settings.certificates.certificates.reissue.title', { name })"
        :message="$t('settings.certificates.certificates.reissue.message')"
        :confirm-label="$t('settings.certificates.certificates.reissue.proceed')"
        :loading="reissue.busy"
        :disabled="!offer.available"
        @confirm="start"
      >
        {{ $t('settings.certificates.certificates.reissue.label') }}
      </ConfirmingButton>
      <p
        v-if="!offer.available"
        class="small text-body-secondary w-100 mb-0"
      >
        {{ t(`settings.certificates.certificates.reissue.unavailable.${offer.reason}`) }}
      </p>
    </template>
  </SettingsCard>
</template>
