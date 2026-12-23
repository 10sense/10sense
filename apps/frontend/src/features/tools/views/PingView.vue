<script setup lang="ts">
import { onMounted, toRefs } from 'vue'
import ToolForm from '@/features/app/components/ToolForm.vue'
import ModelFields from '@/features/app/components/form/ModelFields.vue'
import { useBackgroundPoll } from '@/features/app/composables/useBackgroundPoll'
import { useToolForm } from '../composables/useToolForm'
import PingJobsTable from '../components/PingJobsTable.vue'
import ToolPage from '../components/ToolPage.vue'
import { pingFields } from '../fields'
import { useToolsStore } from '../stores/toolsStore'

/** `embedded`: shown inside another page, which has the heading. */
defineProps<{ embedded?: boolean }>()

const ping = useToolsStore().ping
const { options, loadError, starting, error } = toRefs(ping)
const jobs = ping.jobs

const { draft, errors, rejected, required, valid, invalid, update, submit } = useToolForm(
  ping,
  (form) => ping.start(form)
)

void ping.open()

onMounted(() => {
  void jobs.load()
})
// Statistics of running jobs are polled while the page is open.
useBackgroundPoll(() => jobs.load(), 2000, {
  enabled: () => jobs.rows.some((job) => job.running),
  whileHidden: true,
})
</script>

<template>
  <ToolPage
    :title="$t('tools.ping.title')"
    :embedded="embedded"
    :errors="[loadError, jobs.error]"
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
      <ModelFields
        :fields="pingFields"
        :values="draft"
        :options="options"
        :errors="errors"
        :required="required"
        :valid="valid"
        id-prefix="ping"
        text-base="tools.ping"
        @update="update"
      />
    </ToolForm>

    <section class="border rounded pa-4 mt-4">
      <h2 class="text-title-medium">{{ $t('tools.ping.jobs.title') }}</h2>
      <p class="text-medium-emphasis text-body-small">{{ $t('tools.ping.jobs.hint') }}</p>
      <PingJobsTable
        :jobs="jobs.rows"
        :loading="jobs.loading"
        :failed="!!jobs.error"
        :busy-ids="ping.busyIds"
        @start="ping.startJob"
        @stop="ping.stopJob"
        @remove="ping.removeJob"
      />
    </section>
  </ToolPage>
</template>
