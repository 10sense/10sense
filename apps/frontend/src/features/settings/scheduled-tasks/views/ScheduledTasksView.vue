<script setup lang="ts">
import { onMounted } from 'vue'
import { BTd, BTh } from 'bootstrap-vue-next'
import AddButton from '@/features/app/components/table/AddButton.vue'
import ListTable from '@/features/app/components/table/ListTable.vue'
import RowLink from '@/features/app/components/table/RowLink.vue'
import TableContainer from '@/features/app/components/table/TableContainer.vue'
import SettingsPage from '../../components/SettingsPage.vue'
import { editPath, settingsPaths } from '../../paths'
import { useJobsStore } from '../stores/jobs'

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
    <TableContainer :empty="list.empty">
      <template #empty>{{ $t('settings.scheduled_tasks.empty') }}</template>
      <ListTable
        :caption="$t('settings.scheduled_tasks.caption')"
        :rows="list.rows"
        :row-key="(job) => job.id"
        :to="(job) => editPath(settingsPaths.scheduledTasks, job.id)"
        :loading="list.loading"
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
      <template #add>
        <AddButton :to="`${settingsPaths.scheduledTasks}/create`">
          {{ $t('settings.scheduled_tasks.add') }}
        </AddButton>
      </template>
    </TableContainer>
  </SettingsPage>
</template>
