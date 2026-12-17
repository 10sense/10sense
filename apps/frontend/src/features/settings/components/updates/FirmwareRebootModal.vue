<script setup lang="ts">
import { computed } from 'vue'
import { useTranslation } from 'i18next-vue'
import { useMessage } from '@/lib/useMessage'
import AppDialog from '@/features/app/components/AppDialog.vue'
import { useExpectedDowntime } from '@/features/app/composables/useExpectedDowntime'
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
// This modal tells of the reboot, not the app's connection-lost dialog.
useExpectedDowntime(open)
const title = computed(() =>
  job.title ? render(job.title) : t('settings.updates.job.titles.other')
)
</script>

<template>
  <AppDialog
    v-model="open"
    :title="title"
    locked
  >
    <BootStatusIndicator :message="$t('settings.updates.job.status.rebooting')" />
  </AppDialog>
</template>
