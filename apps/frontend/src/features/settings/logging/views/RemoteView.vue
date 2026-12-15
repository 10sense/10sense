<script setup lang="ts">
import { onMounted } from 'vue'
import { BTd, BTh } from 'bootstrap-vue-next'
import AddButton from '@/features/app/components/table/AddButton.vue'
import ListTable from '@/features/app/components/table/ListTable.vue'
import RowLink from '@/features/app/components/table/RowLink.vue'
import TableContainer from '@/features/app/components/table/TableContainer.vue'
import SettingsPage from '../../components/SettingsPage.vue'
import { editPath, settingsPaths } from '../../paths'
import { destinationLabel, useSyslogDestinationsStore } from '../stores/destinations'
import { useSyslogServiceStore } from '../stores/service'

/** The remote destinations of the logs. */
const { list } = useSyslogDestinationsStore()
const { apply } = useSyslogServiceStore()

onMounted(() => void list.load())
</script>

<template>
  <SettingsPage
    page="logging"
    :error="list.error"
    :retry="list.load"
    :apply="apply"
  >
    <TableContainer :empty="list.empty">
      <template #empty>{{ $t('settings.logging.remote.empty') }}</template>
      <ListTable
        :caption="$t('settings.logging.remote.caption')"
        :rows="list.rows"
        :row-key="(row) => row.id"
        :to="(row) => editPath(settingsPaths.loggingRemote, row.id)"
        :loading="list.loading"
      >
        <template #header>
          <BTh scope="col">{{ $t('settings.logging.remote.columns.description') }}</BTh>
          <BTh scope="col">{{ $t('settings.logging.remote.columns.transport') }}</BTh>
          <BTh scope="col">{{ $t('settings.logging.remote.columns.hostname') }}</BTh>
          <BTh scope="col">{{ $t('settings.logging.remote.columns.port') }}</BTh>
        </template>
        <template #row="{ row, to }">
          <BTh scope="row">
            <!-- Never empty: it is the link to the drawer. -->
            <RowLink :to="to">{{ destinationLabel(row) }}</RowLink>
          </BTh>
          <BTd>{{ row.transport }}</BTd>
          <BTd>{{ row.hostname }}</BTd>
          <BTd>{{ row.port }}</BTd>
        </template>
      </ListTable>
      <template #add>
        <AddButton :to="`${settingsPaths.loggingRemote}/create`">
          {{ $t('settings.logging.remote.add') }}
        </AddButton>
      </template>
    </TableContainer>
  </SettingsPage>
</template>
