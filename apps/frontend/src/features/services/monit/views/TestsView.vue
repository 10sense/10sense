<script setup lang="ts">
import { onMounted } from 'vue'
import AddButton from '@/features/app/components/table/AddButton.vue'
import ListTable from '@/features/app/components/table/ListTable.vue'
import RowLink from '@/features/app/components/table/RowLink.vue'
import TableContainer from '@/features/app/components/table/TableContainer.vue'
import ServicePage from '../../components/ServicePage.vue'
import { createPath, editPath, servicesPaths } from '../../paths'
import MonitGate from '../components/MonitGate.vue'
import { useMonitTestsStore } from '../stores/tests'

/** The tests services run: a condition, and what to do when it holds. */
const { list } = useMonitTestsStore()
onMounted(() => void list.load())
</script>

<template>
  <ServicePage
    page="monit"
    :error="list.error"
    :retry="list.load"
  >
    <MonitGate />
    <TableContainer :empty="list.empty">
      <template #empty>{{ $t('services.monit.tests.empty') }}</template>
      <ListTable
        :caption="$t('services.monit.tests.caption')"
        :rows="list.rows"
        :row-key="(row) => row.id"
        :to="(row) => editPath(servicesPaths.monitTests, row.id)"
        :loading="list.loading"
      >
        <template #header>
          <th scope="col">{{ $t('services.monit.tests.columns.name') }}</th>
          <th scope="col">{{ $t('services.monit.tests.columns.condition') }}</th>
          <th scope="col">{{ $t('services.monit.tests.columns.action') }}</th>
        </template>
        <template #row="{ row, to }">
          <td role="rowheader">
            <RowLink :to="to">{{ row.name }}</RowLink>
          </td>
          <td>{{ row.condition }}</td>
          <td>{{ row.action }}</td>
        </template>
      </ListTable>
      <template #add>
        <AddButton :to="createPath(servicesPaths.monitTests)">
          {{ $t('services.monit.tests.add') }}
        </AddButton>
      </template>
    </TableContainer>
  </ServicePage>
</template>
