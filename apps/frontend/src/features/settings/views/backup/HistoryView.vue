<script setup lang="ts">
import { onMounted } from 'vue'
import ListTable from '@/features/app/components/table/ListTable.vue'
import RowLink from '@/features/app/components/table/RowLink.vue'
import SettingsPage from '../../components/SettingsPage.vue'
import { settingsPaths } from '../../paths'
import { useBackupHistoryStore, type Backup } from '../../stores/backup/history'

const store = useBackupHistoryStore()

onMounted(() => void store.list.load())

const detailPath = ({ id }: Backup) => `${settingsPaths.backupHistory}/edit/${id}`
</script>

<template>
  <SettingsPage
    page="backup"
    :error="store.list.error"
    :retry="store.list.load"
  >
    <ListTable
      :caption="$t('settings.backup.history.caption')"
      :rows="store.list.rows"
      :row-key="(row) => row.id"
      :to="detailPath"
      :loading="store.list.loading"
      :empty-text="store.list.error ? undefined : $t('settings.backup.history.empty')"
    >
      <template #header>
        <th scope="col">{{ $t('settings.backup.history.columns.date') }}</th>
        <th scope="col">{{ $t('settings.backup.history.columns.user') }}</th>
        <th scope="col">{{ $t('settings.backup.history.columns.change') }}</th>
      </template>
      <template #row="{ row, to }">
        <td
          role="rowheader"
          class="text-no-wrap"
        >
          <RowLink :to="to">{{ $t('settings.backup.history.date', { time: row.time }) }}</RowLink>
        </td>
        <td>{{ row.user }}</td>
        <td>{{ row.change }}</td>
      </template>
    </ListTable>
  </SettingsPage>
</template>
