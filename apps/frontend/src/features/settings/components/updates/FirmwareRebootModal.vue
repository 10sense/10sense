<script setup lang="ts">
import { computed } from 'vue'
import { BModal } from 'bootstrap-vue-next'
import { useTranslation } from 'i18next-vue'
import { useMessage } from '@/lib/useMessage'
import BootStatusIndicator from '@/features/power/components/BootStatusIndicator.vue'
import { useFirmwareJobStore } from '../../stores/updates/job'

/**
 * The reboot at the end of a firmware job, as the Power page shows one: a
 * modal that cannot be closed until the firewall is back. The job store
 * follows the reboot; this only shows it.
 */
const { t } = useTranslation()
const { render } = useMessage()
const job = useFirmwareJobStore()

const open = computed({
  get: () => job.status === 'rebooting',
  // Closed only by the reboot ending.
  set: () => {},
})
const title = computed(() =>
  job.title ? render(job.title) : t('settings.updates.job.titles.other')
)
</script>

<template>
  <!-- bootstrap-vue-next 1.5.0: BModal does not set aria-modal. -->
  <BModal
    v-model="open"
    :title="title"
    title-tag="h2"
    title-class="fs-5"
    aria-modal="true"
    centered
    no-header-close
    no-close-on-backdrop
    no-close-on-esc
    no-footer
  >
    <BootStatusIndicator :message="$t('settings.updates.job.status.rebooting')" />
  </BModal>
</template>
