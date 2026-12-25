<script setup lang="ts">
import { computed, onMounted } from 'vue'
import { storeToRefs } from 'pinia'
import { useTranslation } from 'i18next-vue'
import { addressContext } from '@/features/app/addressContext'
import IpAddressLabel from '@/features/app/components/IpAddressLabel.vue'
import ConfirmPopover from '@/features/app/components/ConfirmPopover.vue'
import HelpTip from '@/features/app/components/form/HelpTip.vue'
import OptionSelect from '@/features/app/components/form/OptionSelect.vue'
import SearchField from '@/features/app/components/form/SearchField.vue'
import DataTable from '@/features/app/components/table/DataTable.vue'
import TableContainer from '@/features/app/components/table/TableContainer.vue'
import TableToolbar from '@/features/app/components/table/TableToolbar.vue'
import { useColumns, type DataColumn } from '@/features/app/components/table/useColumns'
import ActionError from '@/features/app/components/ActionError.vue'
import type { Option } from '@shared/zod/common.dto'
import TabPage from '@/features/app/components/TabPage.vue'
import {
  isRemovable,
  useRoutingTableStore,
  type RouteTableFamily,
  type RoutingTableEntry,
} from '../stores/routingTable'

/** The kernel's routing table: sorted, paged, searched and filtered by family. */
const { t } = useTranslation()
const store = useRoutingTableStore()
const { family, search, resolve } = storeToRefs(store)

onMounted(() => void store.list.load())

const familyOptions = computed<Option[]>(() => [
  {
    value: 'all',
    label: t('routing.table.filter.family.options.all', { count: store.familyCounts.all }),
  },
  {
    value: 'ipv4',
    label: t('routing.table.filter.family.options.ipv4', { count: store.familyCounts.ipv4 }),
  },
  {
    value: 'ipv6',
    label: t('routing.table.filter.family.options.ipv6', { count: store.familyCounts.ipv6 }),
  },
])

const columns = computed((): DataColumn<RoutingTableEntry>[] => [
  {
    key: 'destination',
    title: t('routing.table.columns.destination'),
    rowHeader: true,
    cellProps: { class: 'font-weight-regular text-break' },
  },
  { key: 'protocol', title: t('routing.table.columns.protocol') },
  {
    key: 'gateway',
    title: t('routing.table.columns.gateway'),
    cellProps: { class: 'text-break' },
  },
  { key: 'flags', title: t('routing.table.columns.flags'), cellProps: { class: 'text-mono' } },
  { key: 'interface', title: t('routing.table.columns.interface'), value: (r) => r.interfaceName },
  {
    key: 'actions',
    title: t('routing.table.columns.actions'),
    value: () => '',
    sortable: false,
  },
])
const table = useColumns(columns)

const routeName = (r: RoutingTableEntry) =>
  t('routing.table.route_name', { destination: r.destination, gateway: r.gateway })
</script>

<template>
  <TabPage
    :error="store.list.error"
    :retry="store.list.load"
  >
    <TableContainer :empty="store.list.empty">
      <template #empty>{{ $t('routing.table.empty') }}</template>
      <template #toolbar>
        <TableToolbar
          :table="table"
          refreshable
          :loading="store.list.loading"
          @refresh="store.list.load()"
        >
          <SearchField v-model="search" />
          <label
            for="table-family"
            class="d-sr-only"
            >{{ $t('routing.table.filter.family.title') }}</label
          >
          <OptionSelect
            id="table-family"
            :model-value="family"
            :options="familyOptions"
            small
            @update:model-value="family = $event as RouteTableFamily"
          />
          <div class="d-flex align-center ga-1">
            <v-switch
              id="table-resolve"
              v-model="resolve"
              hide-details
              aria-describedby="table-resolve-help"
              :label="$t('routing.table.filter.resolve.label')"
            />
            <HelpTip
              id="table-resolve-help"
              :label="$t('routing.table.filter.resolve.label')"
              :text="$t('routing.table.filter.resolve.help')"
            />
          </div>
        </TableToolbar>
      </template>

      <ActionError :action="store.removal" />
      <DataTable
        :headers="table.headers"
        :items="store.filtered"
        item-value="id"
        :caption="$t('routing.table.title')"
        :loading="store.list.loading"
      >
        <template #item.destination="{ item: row }">
          <IpAddressLabel
            :address="row.destination"
            :context="{ name: 'where-used' }"
          />
        </template>
        <template #item.gateway="{ item: row }">
          <IpAddressLabel
            v-if="row.gateway"
            :address="row.gateway"
            :context="addressContext('gateway', { interfaceName: row.interfaceName })"
          />
        </template>
        <template #item.actions="{ item: row }">
          <ConfirmPopover
            v-if="isRemovable(row)"
            :title="$t('routing.table.remove.title', { name: routeName(row) })"
            :message="$t('routing.table.remove.message')"
            :confirm-label="$t('common.remove')"
            placement="left"
            @confirm="store.removal.run(row)"
          >
            <template #target="{ triggerAttrs }">
              <v-btn
                variant="text"
                size="small"
                class="text-error pa-0"
                :disabled="store.removal.busy"
                v-bind="triggerAttrs"
              >
                {{ $t('common.remove')
                }}<span class="d-sr-only">
                  {{ $t('routing.table.remove.hidden_suffix', { name: routeName(row) }) }}</span
                >
              </v-btn>
            </template>
          </ConfirmPopover>
        </template>
      </DataTable>
    </TableContainer>
  </TabPage>
</template>
