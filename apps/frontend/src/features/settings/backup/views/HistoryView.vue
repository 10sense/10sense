<script setup lang="ts">
import { onMounted } from 'vue'
import ListTable from '@/features/app/components/table/ListTable.vue'
import TableContainer from '@/features/app/components/table/TableContainer.vue'
import RowLink from '@/features/app/components/table/RowLink.vue'
import TabPage from '@/features/app/components/TabPage.vue'
import { settingsPaths } from '../../paths'
import { useBackupHistoryStore, type Backup } from '../stores/history'

const store = useBackupHistoryStore()

onMounted(() => void store.list.load())

const detailPath = ({ id }: Backup) => `${settingsPaths.backupHistory}/edit/${id}`
</script>

<template>
  <TabPage
    :error="store.list.error"
    :retry="store.list.load"
  >
    <TableContainer :empty="store.list.empty">
      <template #empty>{{ $t('settings.backup.history.empty') }}</template>
      <ListTable
        :caption="$t('settings.backup.history.caption')"
        :rows="store.list.rows"
        :row-key="(row) => row.id"
        :to="detailPath"
        :loading="store.list.loading"
      >
        <template #header>
          <th scope="col">{{ $t('settings.backup.history.columns.date') }}</th>
          <th scope="col">{{ $t('settings.backup.history.columns.user') }}</th>
          <th scope="col">{{ $t('settings.backup.history.columns.change') }}</th>
        </template>
        <template #row="{ row, to }">
          <th
            scope="row"
            class="text-no-wrap"
          >
            <RowLink :to="to">{{ $t('settings.backup.history.date', { time: row.time }) }}</RowLink>
          </th>
          <td>{{ row.user }}</td>
          <td>{{ row.change }}</td>
        </template>
      </ListTable>
    </TableContainer>
  </TabPage>
</template>
