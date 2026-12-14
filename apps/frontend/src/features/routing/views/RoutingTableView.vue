<script setup lang="ts">
import { computed, onMounted } from 'vue'
import { storeToRefs } from 'pinia'
import { useTranslation } from 'i18next-vue'
import { BButton, BFormCheckbox, BTd, BTh } from 'bootstrap-vue-next'
import ConfirmPopover from '@/features/app/components/ConfirmPopover.vue'
import HelpTip from '@/features/app/components/form/HelpTip.vue'
import OptionSelect from '@/features/app/components/form/OptionSelect.vue'
import SearchField from '@/features/app/components/form/SearchField.vue'
import DataTable from '@/features/app/components/table/DataTable.vue'
import EmptyState from '@/features/app/components/table/EmptyState.vue'
import TableContainer from '@/features/app/components/table/TableContainer.vue'
import TableToolbar from '@/features/app/components/table/TableToolbar.vue'
import { useDataTable, type DataColumn } from '@/features/app/components/table/useDataTable'
import ActionError from '@/features/settings/components/common/ActionError.vue'
import type { Option } from '@shared/zod/common.dto'
import RoutingPage from '../components/RoutingPage.vue'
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
    id: 'destination',
    label: t('routing.table.columns.destination'),
    value: (r) => r.destination,
    fixed: true,
  },
  { id: 'protocol', label: t('routing.table.columns.protocol'), value: (r) => r.protocol },
  { id: 'gateway', label: t('routing.table.columns.gateway'), value: (r) => r.gateway },
  { id: 'flags', label: t('routing.table.columns.flags'), value: (r) => r.flags },
  { id: 'interface', label: t('routing.table.columns.interface'), value: (r) => r.interfaceName },
  {
    id: 'actions',
    label: t('routing.table.columns.actions'),
    value: () => '',
    unsortable: true,
  },
])
const table = useDataTable({
  rows: computed(() => store.filtered),
  columns,
  rowKey: (r) => r.id,
})

const routeName = (r: RoutingTableEntry) =>
  t('routing.table.route_name', { destination: r.destination, gateway: r.gateway })
</script>

<template>
  <RoutingPage
    page="routes"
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
            class="visually-hidden"
            >{{ $t('routing.table.filter.family.title') }}</label
          >
          <OptionSelect
            id="table-family"
            :model-value="family"
            :options="familyOptions"
            small
            @update:model-value="family = $event as RouteTableFamily"
          />
          <div class="d-flex align-items-center gap-1">
            <BFormCheckbox
              id="table-resolve"
              v-model="resolve"
              :unchecked-value="false"
              switch
              aria-describedby="table-resolve-help"
            >
              {{ $t('routing.table.filter.resolve.label') }}
            </BFormCheckbox>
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
        :table="table"
        :caption="$t('routing.table.title')"
        :loading="store.list.loading"
      >
        <template #cell="{ id, row }">
          <BTh
            v-if="id === 'destination'"
            scope="row"
            class="fw-normal font-monospace text-break"
          >
            {{ row.destination }}
          </BTh>
          <BTd v-else-if="id === 'protocol'">{{ row.protocol }}</BTd>
          <BTd
            v-else-if="id === 'gateway'"
            class="font-monospace text-break"
            >{{ row.gateway }}</BTd
          >
          <BTd
            v-else-if="id === 'flags'"
            class="font-monospace"
            >{{ row.flags }}</BTd
          >
          <BTd v-else-if="id === 'interface'">{{ row.interfaceName }}</BTd>
          <BTd v-else>
            <ConfirmPopover
              v-if="isRemovable(row)"
              :title="$t('routing.table.remove.title', { name: routeName(row) })"
              :message="$t('routing.table.remove.message')"
              :confirm-label="$t('common.remove')"
              placement="left"
              @confirm="store.removal.run(row)"
            >
              <template #target="{ triggerAttrs }">
                <BButton
                  variant="link"
                  size="sm"
                  class="text-danger p-0"
                  :disabled="store.removal.busy"
                  v-bind="triggerAttrs"
                >
                  {{ $t('common.remove')
                  }}<span class="visually-hidden">
                    {{ $t('routing.table.remove.hidden_suffix', { name: routeName(row) }) }}</span
                  >
                </BButton>
              </template>
            </ConfirmPopover>
          </BTd>
        </template>
        <template #empty>
          <EmptyState
            v-if="store.filtersActive"
            :text="$t('services.common.no_matches')"
          />
        </template>
      </DataTable>
    </TableContainer>
  </RoutingPage>
</template>
