<script setup lang="ts">
import { onMounted } from 'vue'
import { BTd, BTh } from 'bootstrap-vue-next'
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
        <BTh scope="col">{{ $t('settings.backup.history.columns.date') }}</BTh>
        <BTh scope="col">{{ $t('settings.backup.history.columns.user') }}</BTh>
        <BTh scope="col">{{ $t('settings.backup.history.columns.change') }}</BTh>
      </template>
      <template #row="{ row, to }">
        <BTh
          scope="row"
          class="text-nowrap"
        >
          <RowLink :to="to">{{ $t('settings.backup.history.date', { time: row.time }) }}</RowLink>
        </BTh>
        <BTd>{{ row.user }}</BTd>
        <BTd>{{ row.change }}</BTd>
      </template>
    </ListTable>
  </SettingsPage>
</template>
