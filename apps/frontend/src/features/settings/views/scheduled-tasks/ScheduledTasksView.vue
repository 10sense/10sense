<script setup lang="ts">
import { FontAwesomeIcon } from '@fortawesome/vue-fontawesome'
import { faPlus } from '@fortawesome/free-solid-svg-icons'
import { onMounted } from 'vue'
import { BTd, BTh, BButton } from 'bootstrap-vue-next'
import ListTable from '@/features/app/components/table/ListTable.vue'
import RowLink from '@/features/app/components/table/RowLink.vue'
import SettingsPage from '../../components/SettingsPage.vue'
import { editPath, settingsPaths } from '../../paths'
import { useJobsStore } from '../../stores/scheduled-tasks/jobs'

const { list, apply } = useJobsStore()
onMounted(() => void list.load())
</script>

<template>
  <SettingsPage
    page="scheduled-tasks"
    :error="list.error"
    :retry="list.load"
    :apply="apply"
  >
    <template #actions>
      <BButton
        :to="`${settingsPaths.scheduledTasks}/create`"
        variant="outline-primary"
        size="sm"
      >
        <FontAwesomeIcon
          :icon="faPlus"
          class="me-2"
          aria-hidden="true"
        />
        {{ $t('settings.scheduled_tasks.add') }}
      </BButton>
    </template>
    <ListTable
      :caption="$t('settings.scheduled_tasks.caption')"
      :rows="list.rows"
      :row-key="(job) => job.id"
      :to="(job) => editPath(settingsPaths.scheduledTasks, job.id)"
      :loading="list.loading"
      :empty-text="list.error ? undefined : $t('settings.scheduled_tasks.empty')"
    >
      <template #header>
        <BTh scope="col">{{ $t('settings.scheduled_tasks.columns.command') }}</BTh>
        <BTh scope="col">{{ $t('settings.scheduled_tasks.columns.minutes') }}</BTh>
        <BTh scope="col">{{ $t('settings.scheduled_tasks.columns.hours') }}</BTh>
        <BTh scope="col">{{ $t('settings.scheduled_tasks.columns.description') }}</BTh>
      </template>
      <template #row="{ row, to }">
        <BTh scope="row">
          <RowLink :to="to">{{ row.command }}</RowLink>
        </BTh>
        <BTd>{{ row.minutes }}</BTd>
        <BTd>{{ row.hours }}</BTd>
        <BTd>{{ row.description || '–' }}</BTd>
      </template>
    </ListTable>
  </SettingsPage>
</template>
