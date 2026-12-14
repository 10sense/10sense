<script setup lang="ts">
import { computed, onMounted } from 'vue'
import { BFormCheckbox, BTd, BTh } from 'bootstrap-vue-next'
import InterfaceBadge from '@/features/app/components/interfaces/InterfaceBadge.vue'
import { useNetworkInterfaceColors } from '@/features/app/components/interfaces/useNetworkInterfaceColors'
import AddButton from '@/features/app/components/table/AddButton.vue'
import ListTable from '@/features/app/components/table/ListTable.vue'
import RowLink from '@/features/app/components/table/RowLink.vue'
import TableContainer from '@/features/app/components/table/TableContainer.vue'
import ActionError from '@/features/settings/components/common/ActionError.vue'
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
          <BTh scope="col">{{ $t('services.captive_portal.zones.columns.enabled') }}</BTh>
          <BTh scope="col">{{ $t('services.captive_portal.zones.columns.description') }}</BTh>
          <BTh scope="col">{{ $t('services.captive_portal.zones.columns.zoneid') }}</BTh>
          <BTh scope="col">{{ $t('services.captive_portal.zones.columns.interfaces') }}</BTh>
          <BTh scope="col">{{ $t('services.captive_portal.zones.columns.auth') }}</BTh>
          <BTh scope="col">{{ $t('services.captive_portal.zones.columns.roaming') }}</BTh>
        </template>
        <template #row="{ row, to }">
          <BTd>
            <BFormCheckbox
              :model-value="row.enabled"
              switch
              :disabled="toggle.busy"
              :aria-label="$t('services.captive_portal.zones.toggle', { name: row.description })"
              @update:model-value="toggle.run(row.id, $event === true, row.description)"
            />
          </BTd>
          <BTh scope="row">
            <RowLink :to="to">{{ row.description }}</RowLink>
          </BTh>
          <BTd>{{ row.zoneid }}</BTd>
          <BTd>
            <span class="d-inline-flex flex-wrap gap-1">
              <InterfaceBadge
                v-for="name in row.interfaces"
                :key="name"
                :name="name"
              />
            </span>
          </BTd>
          <BTd>
            <template v-if="row.auth">{{ row.auth }}</template>
            <span
              v-else
              class="text-body-secondary"
              >{{ $t('services.captive_portal.zones.no_auth') }}</span
            >
          </BTd>
          <BTd>{{ row.roaming ? $t('common.yes') : $t('common.no') }}</BTd>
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
