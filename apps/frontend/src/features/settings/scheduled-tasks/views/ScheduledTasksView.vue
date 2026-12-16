<script setup lang="ts">
import { onMounted } from 'vue'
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
          <th scope="col">{{ $t('settings.scheduled_tasks.columns.command') }}</th>
          <th scope="col">{{ $t('settings.scheduled_tasks.columns.minutes') }}</th>
          <th scope="col">{{ $t('settings.scheduled_tasks.columns.hours') }}</th>
          <th scope="col">{{ $t('settings.scheduled_tasks.columns.description') }}</th>
        </template>
        <template #row="{ row, to }">
          <th scope="row">
            <RowLink :to="to">{{ row.command }}</RowLink>
          </th>
          <td>{{ row.minutes }}</td>
          <td>{{ row.hours }}</td>
          <td>{{ row.description || '–' }}</td>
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
