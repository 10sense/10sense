<script setup lang="ts">
import { onMounted } from 'vue'
import { BTd, BTh } from 'bootstrap-vue-next'
import AddButton from '@/features/app/components/table/AddButton.vue'
import ListTable from '@/features/app/components/table/ListTable.vue'
import RowLink from '@/features/app/components/table/RowLink.vue'
import TableContainer from '@/features/app/components/table/TableContainer.vue'
import ServicePage from '../../components/ServicePage.vue'
import { createPath, editPath, servicesPaths } from '../../paths'
import MonitGate from '../components/MonitGate.vue'
import { useMonitServiceStore } from '../stores/service'
import { useMonitTestsStore } from '../stores/tests'

/** The tests services run: a condition, and what to do when it holds. */
const { list } = useMonitTestsStore()
const { apply, control } = useMonitServiceStore()
onMounted(() => void list.load())
</script>

<template>
  <ServicePage
    page="monit"
    :control="control"
    :error="list.error"
    :retry="list.load"
    :apply="apply"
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
          <BTh scope="col">{{ $t('services.monit.tests.columns.name') }}</BTh>
          <BTh scope="col">{{ $t('services.monit.tests.columns.condition') }}</BTh>
          <BTh scope="col">{{ $t('services.monit.tests.columns.action') }}</BTh>
        </template>
        <template #row="{ row, to }">
          <BTh scope="row">
            <RowLink :to="to">{{ row.name }}</RowLink>
          </BTh>
          <BTd>{{ row.condition }}</BTd>
          <BTd>{{ row.action }}</BTd>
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
