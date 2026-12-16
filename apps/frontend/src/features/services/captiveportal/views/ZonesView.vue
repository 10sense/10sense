<script setup lang="ts">
import { computed, onMounted } from 'vue'
import { BFormCheckbox } from 'bootstrap-vue-next'
import InterfaceBadge from '@/features/app/components/interfaces/InterfaceBadge.vue'
import { useNetworkInterfaceColors } from '@/features/app/components/interfaces/useNetworkInterfaceColors'
import AddButton from '@/features/app/components/table/AddButton.vue'
import ListTable from '@/features/app/components/table/ListTable.vue'
import RowLink from '@/features/app/components/table/RowLink.vue'
import TableContainer from '@/features/app/components/table/TableContainer.vue'
import ActionError from '@/features/app/components/ActionError.vue'
import ServicePage from '../../components/ServicePage.vue'
import { createPath, editPath, servicesPaths } from '../../paths'
import CaptivePortalGate from '../components/CaptivePortalGate.vue'
import { useCaptivePortalServiceStore } from '../stores/service'
import { useCaptivePortalZonesStore } from '../stores/zones'

/** The zones: which interfaces the portal guards, and how clients log in. */
const { list, toggle } = useCaptivePortalZonesStore()
const { apply, control } = useCaptivePortalServiceStore()
onMounted(() => void list.load())

const interfaces = computed(() => [...new Set(list.rows.flatMap((row) => row.interfaces))].sort())
useNetworkInterfaceColors(interfaces)
</script>

<template>
  <ServicePage
    page="captivePortal"
    :control="control"
    :error="list.error"
    :retry="list.load"
    :apply="apply"
  >
    <CaptivePortalGate />
    <TableContainer :empty="list.empty">
      <template #empty>{{ $t('services.captive_portal.zones.empty') }}</template>
      <ActionError :action="toggle" />
      <ListTable
        :caption="$t('services.captive_portal.zones.caption')"
        :rows="list.rows"
        :row-key="(row) => row.id"
        :to="(row) => editPath(servicesPaths.captivePortalZones, row.id)"
        :loading="list.loading"
      >
        <template #header>
          <th scope="col">{{ $t('services.captive_portal.zones.columns.enabled') }}</th>
          <th scope="col">{{ $t('services.captive_portal.zones.columns.description') }}</th>
          <th scope="col">{{ $t('services.captive_portal.zones.columns.zoneid') }}</th>
          <th scope="col">{{ $t('services.captive_portal.zones.columns.interfaces') }}</th>
          <th scope="col">{{ $t('services.captive_portal.zones.columns.auth') }}</th>
          <th scope="col">{{ $t('services.captive_portal.zones.columns.roaming') }}</th>
        </template>
        <template #row="{ row, to }">
          <td>
            <BFormCheckbox
              :model-value="row.enabled"
              switch
              :disabled="toggle.busy"
              :aria-label="$t('services.captive_portal.zones.toggle', { name: row.description })"
              @update:model-value="toggle.run(row.id, $event === true, row.description)"
            />
          </td>
          <th scope="row">
            <RowLink :to="to">{{ row.description }}</RowLink>
          </th>
          <td>{{ row.zoneid }}</td>
          <td>
            <span class="d-inline-flex flex-wrap ga-1">
              <InterfaceBadge
                v-for="name in row.interfaces"
                :key="name"
                :name="name"
              />
            </span>
          </td>
          <td>
            <template v-if="row.auth">{{ row.auth }}</template>
            <span
              v-else
              class="text-medium-emphasis"
              >{{ $t('services.captive_portal.zones.no_auth') }}</span
            >
          </td>
          <td>{{ row.roaming ? $t('common.yes') : $t('common.no') }}</td>
        </template>
      </ListTable>
      <template #add>
        <AddButton :to="createPath(servicesPaths.captivePortalZones)">
          {{ $t('services.captive_portal.zones.add') }}
        </AddButton>
      </template>
    </TableContainer>
  </ServicePage>
</template>
