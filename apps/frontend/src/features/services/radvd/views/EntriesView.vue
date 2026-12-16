<script setup lang="ts">
import { computed, onMounted } from 'vue'
import { BFormCheckbox } from 'bootstrap-vue-next'
import InterfaceBadge from '@/features/app/components/interfaces/InterfaceBadge.vue'
import { useNetworkInterfaceColors } from '@/features/app/components/interfaces/useNetworkInterfaceColors'
import AddButton from '@/features/app/components/table/AddButton.vue'
import ListTable from '@/features/app/components/table/ListTable.vue'
import RowLink from '@/features/app/components/table/RowLink.vue'
import TableContainer from '@/features/app/components/table/TableContainer.vue'
import TableToolbar from '@/features/app/components/table/TableToolbar.vue'
import ActionError from '@/features/app/components/ActionError.vue'
import ServicePage from '../../components/ServicePage.vue'
import { createPath, editPath, servicesPaths } from '../../paths'
import { useRadvdEntriesStore } from '../stores/entries'
import { useRadvdServiceStore } from '../stores/service'

/** The interfaces that send router advertisements, and how. */
const { list, toggle } = useRadvdEntriesStore()
const { apply, control } = useRadvdServiceStore()
onMounted(() => void list.load())

const interfaces = computed(() => [...new Set(list.rows.map((row) => row.interfaceName))].sort())
useNetworkInterfaceColors(interfaces)
</script>

<template>
  <ServicePage
    page="routerAdvertisements"
    :control="control"
    :error="list.error"
    :retry="list.load"
    :apply="apply"
  >
    <TableContainer :empty="list.empty">
      <template #empty>{{ $t('services.router_advertisements.entries.empty') }}</template>
      <template #toolbar>
        <TableToolbar
          refreshable
          :loading="list.loading"
          @refresh="list.load()"
        />
      </template>
      <ActionError :action="toggle" />
      <ListTable
        :caption="$t('services.router_advertisements.entries.caption')"
        :rows="list.rows"
        :row-key="(row) => row.id"
        :to="(row) => editPath(servicesPaths.routerAdvertisementsInterfaces, row.id)"
        :loading="list.loading"
      >
        <template #header>
          <th scope="col">{{ $t('services.router_advertisements.entries.columns.enabled') }}</th>
          <th scope="col">{{ $t('services.router_advertisements.entries.columns.interface') }}</th>
          <th scope="col">{{ $t('services.router_advertisements.entries.columns.mode') }}</th>
          <th scope="col">
            {{ $t('services.router_advertisements.entries.columns.min_interval') }}
          </th>
          <th scope="col">
            {{ $t('services.router_advertisements.entries.columns.max_interval') }}
          </th>
        </template>
        <template #row="{ row, to }">
          <td>
            <BFormCheckbox
              :model-value="row.enabled"
              switch
              :disabled="toggle.busy"
              :aria-label="
                $t('services.router_advertisements.entries.toggle', { name: row.interfaceName })
              "
              @update:model-value="toggle.run(row.id, $event === true, row.interfaceName)"
            />
          </td>
          <th scope="row">
            <RowLink :to="to"><InterfaceBadge :name="row.interfaceName" /></RowLink>
          </th>
          <td>{{ row.mode }}</td>
          <td>{{ row.minInterval }}</td>
          <td>{{ row.maxInterval }}</td>
        </template>
      </ListTable>
      <template #add>
        <AddButton :to="createPath(servicesPaths.routerAdvertisementsInterfaces)">
          {{ $t('services.router_advertisements.entries.add') }}
        </AddButton>
      </template>
    </TableContainer>
  </ServicePage>
</template>
