<script setup lang="ts">
import { onMounted } from 'vue'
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
          <th scope="col">{{ $t('settings.logging.remote.columns.description') }}</th>
          <th scope="col">{{ $t('settings.logging.remote.columns.transport') }}</th>
          <th scope="col">{{ $t('settings.logging.remote.columns.hostname') }}</th>
          <th scope="col">{{ $t('settings.logging.remote.columns.port') }}</th>
        </template>
        <template #row="{ row, to }">
          <th scope="row">
            <!-- Never empty: it is the link to the drawer. -->
            <RowLink :to="to">{{ destinationLabel(row) }}</RowLink>
          </th>
          <td>{{ row.transport }}</td>
          <td>{{ row.hostname }}</td>
          <td>{{ row.port }}</td>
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
