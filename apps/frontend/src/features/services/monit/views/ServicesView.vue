<script setup lang="ts">
import { onMounted } from 'vue'
import { BFormCheckbox, BTd, BTh } from 'bootstrap-vue-next'
import AddButton from '@/features/app/components/table/AddButton.vue'
import ListTable from '@/features/app/components/table/ListTable.vue'
import RowLink from '@/features/app/components/table/RowLink.vue'
import TableContainer from '@/features/app/components/table/TableContainer.vue'
import ActionError from '@/features/settings/components/common/ActionError.vue'
import ServicePage from '../../components/ServicePage.vue'
import { createPath, editPath, servicesPaths } from '../../paths'
import MonitGate from '../components/MonitGate.vue'
import { useMonitServiceStore } from '../stores/service'
import { useMonitServicesStore } from '../stores/services'

/** The services Monit checks, and the tests each runs. */
const { list, toggle } = useMonitServicesStore()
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
      <template #empty>{{ $t('services.monit.services.empty') }}</template>
      <ActionError :action="toggle" />
      <ListTable
        :caption="$t('services.monit.services.caption')"
        :rows="list.rows"
        :row-key="(row) => row.id"
        :to="(row) => editPath(servicesPaths.monitServices, row.id)"
        :loading="list.loading"
      >
        <template #header>
          <BTh scope="col">{{ $t('services.monit.services.columns.enabled') }}</BTh>
          <BTh scope="col">{{ $t('services.monit.services.columns.name') }}</BTh>
          <BTh scope="col">{{ $t('services.monit.services.columns.type') }}</BTh>
          <BTh scope="col">{{ $t('services.monit.services.columns.tests') }}</BTh>
          <BTh scope="col">{{ $t('services.monit.services.columns.description') }}</BTh>
        </template>
        <template #row="{ row, to }">
          <BTd>
            <BFormCheckbox
              :model-value="row.enabled"
              switch
              :disabled="toggle.busy"
              :aria-label="$t('services.monit.services.toggle', { name: row.name })"
              @update:model-value="toggle.run(row.id, $event === true, row.name)"
            />
          </BTd>
          <BTh scope="row">
            <RowLink :to="to">{{ row.name }}</RowLink>
          </BTh>
          <BTd>{{ row.type }}</BTd>
          <BTd>{{ row.tests.join(', ') || '–' }}</BTd>
          <BTd>{{ row.description }}</BTd>
        </template>
      </ListTable>
      <template #add>
        <AddButton :to="createPath(servicesPaths.monitServices)">
          {{ $t('services.monit.services.add') }}
        </AddButton>
      </template>
    </TableContainer>
  </ServicePage>
</template>
