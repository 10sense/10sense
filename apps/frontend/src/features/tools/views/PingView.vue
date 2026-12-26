<script setup lang="ts">
import { toRefs } from 'vue'
import ToolForm from '@/features/app/components/ToolForm.vue'
import LoadErrorNotice from '@/features/app/components/LoadErrorNotice.vue'
import FormFields from '@/features/app/components/form/FormFields.vue'
import { useBackgroundPoll } from '@/features/app/composables/useBackgroundPoll'
import { useToolForm } from '../composables/useToolForm'
import PingJobsTable from '../components/PingJobsTable.vue'
import ToolPage from '../components/ToolPage.vue'
import { pingFields } from '../fields'
import { useToolsStore } from '../stores/toolsStore'

/** `embedded`: shown inside another page, which has the heading. */
defineProps<{ embedded?: boolean }>()

const ping = useToolsStore().ping
const { loadError, starting, error } = toRefs(ping)
const jobs = ping.jobs

const { draft, rejected, invalid, submit } = useToolForm(
  ping,
  { fields: pingFields, textBase: 'tools.ping', idPrefix: 'ping' },
  (form) => ping.start(form)
)

void ping.open()
void jobs.load()
// Statistics of running jobs are polled while the page is open.
useBackgroundPoll(() => jobs.loadQuietly(), 2000, {
  enabled: () => jobs.rows.some((job) => job.running),
  whileHidden: true,
})
</script>

<template>
  <ToolPage
    :title="$t('tools.ping.title')"
    :embedded="embedded"
    :errors="[loadError]"
  >
    <ToolForm
      v-if="draft"
      :submit-label="$t('tools.ping.start')"
      :busy-label="$t('tools.ping.starting')"
      :busy="starting"
      :error="error"
      :errors="rejected"
      :invalid="invalid"
      @submit="submit"
    >
      <FormFields />
    </ToolForm>

    <section class="border rounded pa-4 mt-4">
      <h2 class="text-title-medium">{{ $t('tools.ping.jobs.title') }}</h2>
      <p class="text-medium-emphasis text-body-small">{{ $t('tools.ping.jobs.hint') }}</p>
      <LoadErrorNotice :error="jobs.error">
        <PingJobsTable
          :jobs="jobs.rows"
          :loading="jobs.loading"
          :busy-ids="ping.busyIds"
          @start="ping.startJob"
          @stop="ping.stopJob"
          @remove="ping.removeJob"
        />
      </LoadErrorNotice>
    </section>
  </ToolPage>
</template>
