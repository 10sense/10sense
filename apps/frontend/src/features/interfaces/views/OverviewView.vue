<script setup lang="ts">
import { computed, onMounted, useTemplateRef } from 'vue'
import { useTranslation } from 'i18next-vue'
import { BBadge, BTd, BTh } from 'bootstrap-vue-next'
import { faPlug, faPlugCircleXmark } from '@fortawesome/free-solid-svg-icons'
import { FontAwesomeIcon } from '@fortawesome/vue-fontawesome'
import LoadErrorAlert from '@/features/app/components/LoadErrorAlert.vue'
import PendingChangesBar from '@/features/app/components/PendingChangesBar.vue'
import ListTable from '@/features/app/components/table/ListTable.vue'
import RowLink from '@/features/app/components/table/RowLink.vue'
import TableContainer from '@/features/app/components/table/TableContainer.vue'
import TableToolbar from '@/features/app/components/table/TableToolbar.vue'
import { keepFocus } from '@/features/settings/components/common/keepFocus'
import { useMessage } from '@/lib/useMessage'
import type { InterfaceRow } from '../stores/overview'
import { assignPath, editPath, interfacesPaths } from '../paths'
import { useInterfacesAssignmentStore } from '../stores/assignment'
import { useInterfacesOverviewStore } from '../stores/overview'

/** The assigned interfaces and their state; below, the devices not assigned yet. */
const { list } = useInterfacesOverviewStore()
const assignment = useInterfacesAssignmentStore()
const { apply, devices, checkPending } = assignment
const { render } = useMessage()
const { t } = useTranslation()

onMounted(() => {
  void list.load()
  void devices.load()
  void checkPending()
})

const error = computed(() => list.error ?? devices.error)
/** Not known until both lists have loaded. */
const unassignedEmpty = computed(() =>
  list.empty === null || devices.empty === null ? null : assignment.unassigned.length === 0
)

/** Upstream's assignment icon: a plug, green while enabled; unplugged and grey until applied. */
const iconOf = (row: InterfaceRow) => (row.pending ? faPlugCircleXmark : faPlug)
function stateOf(row: InterfaceRow): string {
  if (row.pending) {
    return row.enabled
      ? t('interfaces.overview.pending_enabled')
      : t('interfaces.overview.pending_disabled')
  }
  return row.enabled ? t('interfaces.overview.enabled') : t('interfaces.overview.disabled')
}
const heading = useTemplateRef<HTMLElement>('heading')
function retry() {
  // The Retry button goes with the error.
  void keepFocus(
    async () => void (await Promise.all([list.load(), devices.load()])),
    () => heading.value
  )
}
function onApply() {
  void keepFocus(
    () => apply.apply(),
    () => heading.value
  )
}
</script>

<template>
  <div>
    <h1
      ref="heading"
      class="h5 mb-3"
      tabindex="-1"
    >
      {{ $t('interfaces.overview.title') }}
    </h1>
    <PendingChangesBar
      :pending="apply.pending"
      :applying="apply.applying"
      :error="apply.error ? render(apply.error) : undefined"
      @apply="onApply"
    />
    <div role="alert">
      <LoadErrorAlert
        v-if="error"
        :message="render(error)"
        @retry="retry"
      />
    </div>

    <TableContainer :empty="list.empty">
      <template #empty>{{ $t('interfaces.overview.empty') }}</template>
      <template #toolbar>
        <TableToolbar
          refreshable
          :loading="list.loading"
          @refresh="list.load()"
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
          <BTh scope="col">{{ $t('interfaces.overview.columns.interface') }}</BTh>
          <BTh scope="col">{{ $t('interfaces.overview.columns.device') }}</BTh>
          <BTh scope="col">{{ $t('interfaces.overview.columns.ipv4') }}</BTh>
          <BTh scope="col">{{ $t('interfaces.overview.columns.ipv6') }}</BTh>
        </template>
        <template #row="{ row, to }">
          <BTh scope="row">
            <span
              class="me-2"
              :title="stateOf(row)"
            >
              <FontAwesomeIcon
                :icon="iconOf(row)"
                :class="row.enabled && !row.pending ? 'text-success' : 'text-secondary'"
                aria-hidden="true"
              />
              <span class="visually-hidden">{{ stateOf(row) }}</span>
            </span>
            <RowLink :to="to"
              ><BBadge
                variant="info"
                pill
                >{{ row.name }}</BBadge
              ></RowLink
            >
          </BTh>
          <BTd>{{ row.device }}</BTd>
          <BTd class="text-break">{{ row.ipv4 }}</BTd>
          <BTd class="text-break">{{ row.ipv6 }}</BTd>
        </template>
      </ListTable>
    </TableContainer>

    <h2 class="h6 mt-4">{{ $t('interfaces.unassigned.title') }}</h2>
    <TableContainer :empty="unassignedEmpty">
      <template #empty>{{ $t('interfaces.unassigned.empty') }}</template>
      <ListTable
        :caption="$t('interfaces.unassigned.caption')"
        :rows="assignment.unassigned"
        :row-key="(row) => row.device"
        :to="(row) => assignPath(interfacesPaths.interfaces, row.device)"
        :is-current="(row) => $route.query.device === row.device"
        :loading="devices.loading"
      >
        <template #header>
          <BTh scope="col">{{ $t('interfaces.unassigned.columns.device') }}</BTh>
          <BTh scope="col">{{ $t('interfaces.unassigned.columns.details') }}</BTh>
        </template>
        <template #row="{ row, to }">
          <BTh scope="row">
            <RowLink :to="to">{{ row.device }}</RowLink>
          </BTh>
          <BTd class="text-break">{{ row.details }}</BTd>
        </template>
      </ListTable>
    </TableContainer>
  </div>
</template>
