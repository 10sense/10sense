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
import { useMonitAlertsStore } from '../stores/alerts'
import { useMonitServiceStore } from '../stores/service'

/** Who gets mail about which events. */
const { list, toggle } = useMonitAlertsStore()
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
      <template #empty>{{ $t('services.monit.alerts.empty') }}</template>
      <ActionError :action="toggle" />
      <ListTable
        :caption="$t('services.monit.alerts.caption')"
        :rows="list.rows"
        :row-key="(row) => row.id"
        :to="(row) => editPath(servicesPaths.monitAlerts, row.id)"
        :loading="list.loading"
      >
        <template #header>
          <th scope="col">{{ $t('services.monit.alerts.columns.enabled') }}</th>
          <th scope="col">{{ $t('services.monit.alerts.columns.recipient') }}</th>
          <th scope="col">{{ $t('services.monit.alerts.columns.noton') }}</th>
          <th scope="col">{{ $t('services.monit.alerts.columns.events') }}</th>
          <th scope="col">{{ $t('services.monit.alerts.columns.description') }}</th>
        </template>
        <template #row="{ row, to }">
          <td>
            <BFormCheckbox
              :model-value="row.enabled"
              switch
              :disabled="toggle.busy"
              :aria-label="$t('services.monit.alerts.toggle', { name: row.recipient })"
              @update:model-value="toggle.run(row.id, $event === true, row.recipient)"
            />
          </td>
          <th scope="row">
            <RowLink :to="to">{{ row.recipient }}</RowLink>
          </th>
          <td>{{ row.noton ? $t('common.yes') : $t('common.no') }}</td>
          <td>{{ row.events.join(', ') || '–' }}</td>
          <td>{{ row.description }}</td>
        </template>
      </ListTable>
      <template #add>
        <AddButton :to="createPath(servicesPaths.monitAlerts)">
          {{ $t('services.monit.alerts.add') }}
        </AddButton>
      </template>
    </TableContainer>
  </ServicePage>
</template>
