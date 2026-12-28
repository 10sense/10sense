<script setup lang="ts">
import { computed, onMounted } from 'vue'
import { useTranslation } from 'i18next-vue'
import LoadErrorNotice from '@/features/app/components/LoadErrorNotice.vue'
import ListTable from '@/features/app/components/table/ListTable.vue'
import RowLink from '@/features/app/components/table/RowLink.vue'
import TableContainer from '@/features/app/components/table/TableContainer.vue'
import TableToolbar from '@/features/app/components/table/TableToolbar.vue'
import PendingChangesButton from '@/features/app/components/PendingChangesButton.vue'
import type { InterfaceRow } from '../stores/overview'
import { assignPath, editPath, interfacesPaths } from '../../paths'
import { useInterfacesAssignmentStore } from '../stores/assignment'
import { useInterfacesOverviewStore } from '../stores/overview'
import { mdiPowerPlug, mdiPowerPlugOff } from '@mdi/js'

/** The assigned interfaces and their state; below, the devices not assigned yet. */
const { list } = useInterfacesOverviewStore()
const assignment = useInterfacesAssignmentStore()
const { devices, pending } = assignment
const { t } = useTranslation()

onMounted(() => {
  void list.load()
  void devices.load()
  void pending.load()
})

function refresh() {
  void list.load()
  void pending.load()
}

/** Not known until both lists have loaded. */
const unassignedEmpty = computed(() =>
  list.empty === null || devices.empty === null ? null : assignment.unassigned.length === 0
)
/** The devices, or the first load of the interfaces, without which it is not known which are unassigned. */
const unassignedLoading = computed(() => devices.loading || (list.empty === null && list.loading))

/** Upstream's assignment icon: a plug, green while enabled; unplugged and grey until applied. */
const iconOf = (row: InterfaceRow) => (row.pending ? mdiPowerPlugOff : mdiPowerPlug)
function stateOf(row: InterfaceRow): string {
  if (row.pending) {
    return row.enabled
      ? t('interfaces.overview.pending_enabled')
      : t('interfaces.overview.pending_disabled')
  }
  return row.enabled ? t('interfaces.overview.enabled') : t('interfaces.overview.disabled')
}
</script>

<template>
  <div>
    <div class="d-flex flex-wrap align-center justify-space-between ga-2 mb-3">
      <h1
        class="text-title-large mb-0"
        tabindex="-1"
      >
        {{ $t('interfaces.overview.title') }}
      </h1>
      <LoadErrorNotice :error="pending.error" />
      <PendingChangesButton />
    </div>
    <TableContainer
      :empty="list.empty"
      :error="list.error"
    >
      <template #empty>{{ $t('interfaces.overview.empty') }}</template>
      <template #toolbar>
        <TableToolbar
          refreshable
          :loading="list.loading"
          @refresh="refresh"
        />
      </template>
      <ListTable
        :caption="$t('interfaces.overview.caption')"
        :rows="list.rows"
        :row-key="(row) => row.id"
        :to="(row) => (row.editable ? editPath(interfacesPaths.interfaces, row.id) : undefined)"
        :loading="list.loading"
      >
        <template #header>
          <th scope="col">{{ $t('interfaces.overview.columns.interface') }}</th>
          <th scope="col">{{ $t('interfaces.overview.columns.device') }}</th>
          <th scope="col">{{ $t('interfaces.overview.columns.ipv4') }}</th>
          <th scope="col">{{ $t('interfaces.overview.columns.ipv6') }}</th>
        </template>
        <template #row="{ row, to }">
          <th scope="row">
            <span
              class="me-2"
              :title="stateOf(row)"
            >
              <v-icon
                :icon="iconOf(row)"
                :class="row.enabled && !row.pending ? 'text-success' : 'text-medium-emphasis'"
                aria-hidden="true"
              />
              <span class="d-sr-only">{{ stateOf(row) }}</span>
            </span>
            <RowLink :to="to"
              ><v-status-chip color="info">{{ row.name }}</v-status-chip></RowLink
            >
          </th>
          <td>{{ row.device }}</td>
          <td class="text-break">{{ row.ipv4 }}</td>
          <td class="text-break">{{ row.ipv6 }}</td>
        </template>
      </ListTable>
    </TableContainer>

    <h2 class="text-title-medium mt-4">{{ $t('interfaces.unassigned.title') }}</h2>
    <TableContainer
      :empty="unassignedEmpty"
      :error="devices.error"
    >
      <template #empty>{{ $t('interfaces.unassigned.empty') }}</template>
      <ListTable
        :caption="$t('interfaces.unassigned.caption')"
        :rows="assignment.unassigned"
        :row-key="(row) => row.device"
        :to="(row) => assignPath(interfacesPaths.interfaces, row.device)"
        :is-current="(row) => $route.query.device === row.device"
        :loading="unassignedLoading"
      >
        <template #header>
          <th scope="col">{{ $t('interfaces.unassigned.columns.device') }}</th>
          <th scope="col">{{ $t('interfaces.unassigned.columns.details') }}</th>
        </template>
        <template #row="{ row, to }">
          <th scope="row">
            <RowLink :to="to">{{ row.device }}</RowLink>
          </th>
          <td class="text-break">{{ row.details }}</td>
        </template>
      </ListTable>
    </TableContainer>
  </div>
</template>
