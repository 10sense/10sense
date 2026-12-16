<script setup lang="ts">
import { onMounted } from 'vue'
import { BFormCheckbox } from 'bootstrap-vue-next'
import AddButton from '@/features/app/components/table/AddButton.vue'
import ListTable from '@/features/app/components/table/ListTable.vue'
import RowLink from '@/features/app/components/table/RowLink.vue'
import TableContainer from '@/features/app/components/table/TableContainer.vue'
import ActionError from '@/features/app/components/ActionError.vue'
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
          <th scope="col">{{ $t('services.monit.services.columns.enabled') }}</th>
          <th scope="col">{{ $t('services.monit.services.columns.name') }}</th>
          <th scope="col">{{ $t('services.monit.services.columns.type') }}</th>
          <th scope="col">{{ $t('services.monit.services.columns.tests') }}</th>
          <th scope="col">{{ $t('services.monit.services.columns.description') }}</th>
        </template>
        <template #row="{ row, to }">
          <td>
            <BFormCheckbox
              :model-value="row.enabled"
              switch
              :disabled="toggle.busy"
              :aria-label="$t('services.monit.services.toggle', { name: row.name })"
              @update:model-value="toggle.run(row.id, $event === true, row.name)"
            />
          </td>
          <th scope="row">
            <RowLink :to="to">{{ row.name }}</RowLink>
          </th>
          <td>{{ row.type }}</td>
          <td>{{ row.tests.join(', ') || '–' }}</td>
          <td>{{ row.description }}</td>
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
