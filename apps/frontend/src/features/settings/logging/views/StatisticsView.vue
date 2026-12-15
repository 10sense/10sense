<script setup lang="ts">
import { onMounted } from 'vue'
import { BTd, BTh } from 'bootstrap-vue-next'
import ListTable from '@/features/app/components/table/ListTable.vue'
import RowLink from '@/features/app/components/table/RowLink.vue'
import TableContainer from '@/features/app/components/table/TableContainer.vue'
import RefreshButton from '@/features/app/components/RefreshButton.vue'
import CounterValue from '../components/CounterValue.vue'
import SettingsPage from '../../components/SettingsPage.vue'
import { editPath, settingsPaths } from '../../paths'
import { useSyslogStatisticsStore } from '../stores/statistics'

/** The syslog-ng objects with their counters. A refresh keeps the rows on screen. */
const store = useSyslogStatisticsStore()
const { list } = store

onMounted(() => void list.load())
</script>

<template>
  <SettingsPage
    page="logging"
    :error="list.error"
    :retry="list.load"
  >
    <TableContainer :empty="list.empty">
      <template #empty>{{ $t('settings.logging.statistics.empty') }}</template>
      <ListTable
        :caption="$t('settings.logging.statistics.caption')"
        :rows="list.rows"
        :row-key="(row) => row.id"
        :to="(row) => editPath(settingsPaths.loggingStatistics, row.id)"
        :loading="list.loading"
      >
        <template #header>
          <BTh scope="col">{{ $t('settings.logging.statistics.columns.source') }}</BTh>
          <BTh scope="col">{{ $t('settings.logging.statistics.columns.type') }}</BTh>
          <BTh scope="col">{{ $t('settings.logging.statistics.columns.processed') }}</BTh>
          <BTh scope="col">{{ $t('settings.logging.statistics.columns.dropped') }}</BTh>
        </template>
        <template #row="{ row, to }">
          <BTh scope="row">
            <RowLink :to="to">{{ row.source }}</RowLink>
          </BTh>
          <BTd>{{ row.type }}</BTd>
          <BTd><CounterValue :value="row.processed" /></BTd>
          <BTd><CounterValue :value="row.dropped" /></BTd>
        </template>
      </ListTable>
      <template #actions>
        <RefreshButton
          :loading="list.loading"
          @click="list.load()"
        />
      </template>
    </TableContainer>
  </SettingsPage>
</template>
