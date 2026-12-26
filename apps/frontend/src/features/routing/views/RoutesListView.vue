<script setup lang="ts">
import { computed, onMounted } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useTranslation } from 'i18next-vue'
import { mdiCancel, mdiCheckCircleOutline, mdiDeleteOutline } from '@mdi/js'
import ConfirmingButton from '@/features/app/components/ConfirmingButton.vue'
import BulkSelectionActions from '@/features/app/components/BulkSelectionActions.vue'
import OptionSelect from '@/features/app/components/form/OptionSelect.vue'
import AddButton from '@/features/app/components/table/AddButton.vue'
import DataTable from '@/features/app/components/table/DataTable.vue'
import RowLink from '@/features/app/components/table/RowLink.vue'
import TableContainer from '@/features/app/components/table/TableContainer.vue'
import TableToolbar from '@/features/app/components/table/TableToolbar.vue'
import { useColumns, type DataColumn } from '@/features/app/components/table/useColumns'
import ActionError from '@/features/app/components/ActionError.vue'
import { leaveUnasked } from '@/features/app/leaveGuard'
import { formatList } from '@/lib/format'
import type { Option } from '@shared/zod/common.dto'
import { bulkSelectionSlice } from '@/store/slices'
import TabPage from '@/features/app/components/TabPage.vue'
import { routingPaths } from '../paths'
import {
  routeLabel,
  useStaticRoutesStore,
  type RouteFamily,
  type StaticRoute,
} from '../stores/staticRoutes'

/** The static routes, filtered by address family; the chosen ones can be enabled, disabled or removed together. */
const { t } = useTranslation()
const route = useRoute()
const router = useRouter()
const store = useStaticRoutesStore()

onMounted(() => void store.list.load())

const familyOptions = computed<Option[]>(() => [
  {
    value: 'all',
    label: t('routing.routes.filter.family.options.all', { count: store.familyCounts.all }),
  },
  {
    value: 'inet',
    label: t('routing.routes.filter.family.options.inet', { count: store.familyCounts.inet }),
  },
  {
    value: 'inet6',
    label: t('routing.routes.filter.family.options.inet6', { count: store.familyCounts.inet6 }),
  },
])

const columns = computed((): DataColumn<StaticRoute>[] => [
  {
    key: 'network',
    title: t('routing.routes.columns.network'),
    rowHeader: true,
    cellProps: { class: 'text-no-wrap' },
  },
  { key: 'gateway', title: t('routing.routes.columns.gateway'), value: (r) => r.gatewayLabel },
  {
    key: 'description',
    title: t('routing.routes.columns.description'),
    value: (r) => r.description || '–',
  },
])
const table = useColumns(columns)

const detailPath = (r: StaticRoute) => `${routingPaths.staticRoutes}/edit/${r.id}`

/** Only routes shown stay chosen, so a bulk action never hits hidden ones. */
const selection = bulkSelectionSlice(
  () => store.filtered,
  (r: StaticRoute) => r.id
)
const selected = computed(() => selection.rows)
const selectedIds = computed(() => selected.value.map((r) => r.id))
const canEnable = computed(() => selected.value.some((r) => r.disabled))
const canDisable = computed(() => selected.value.some((r) => !r.disabled))

// One message for one or several routes: the plural is the catalog's business.
const removeParams = computed(() => ({
  count: selected.value.length,
  name: selected.value[0] ? routeLabel(selected.value[0]) : '',
}))

async function removeSelected() {
  await store.removeMany.run(selectedIds.value)
  // The drawer can't stay open on a route that no longer exists.
  const open = route.params.id
  if (typeof open === 'string' && !store.list.rows.some((r) => r.id === open)) {
    await leaveUnasked(router, routingPaths.staticRoutes)
  }
}
</script>

<template>
  <TabPage
    :error="store.list.error"
    :retry="store.list.load"
  >
    <TableContainer :empty="store.list.empty">
      <template #empty>{{ $t('routing.routes.empty') }}</template>
      <template #toolbar>
        <TableToolbar>
          <label
            for="route-family"
            class="d-sr-only"
            >{{ $t('routing.routes.filter.family.title') }}</label
          >
          <OptionSelect
            id="route-family"
            :model-value="store.family"
            :options="familyOptions"
            small
            @update:model-value="store.family = $event as RouteFamily"
          />
        </TableToolbar>
      </template>

      <!-- Upstream flags each network group with several routes when ECMP is off. -->
      <v-alert
        v-if="store.ecmpEnabled === false && store.sharedNetworks.length > 0"
        color="warning"
        role="note"
        class="mb-3"
      >
        {{ $t('routing.routes.ecmp_disabled', { networks: formatList(store.sharedNetworks) }) }}
      </v-alert>
      <ActionError :action="store.toggle" />
      <ActionError :action="store.removeMany" />

      <DataTable
        v-model:selected="selection.ids"
        :headers="table.headers"
        :items="store.filtered"
        item-value="id"
        :caption="$t('routing.routes.caption')"
        :to="detailPath"
        selectable
        select-strategy="all"
        :row-enabled="(r) => !r.disabled"
        :loading="store.list.loading"
      >
        <template #item.network="{ item: row, to }">
          <RowLink
            :to="to"
            :enabled="!row.disabled"
          >
            {{ row.network }}
          </RowLink>
        </template>
      </DataTable>

      <BulkSelectionActions
        :selected-count="selection.rows.length"
        @clear="selection.clear()"
      >
        <v-btn
          :prepend-icon="mdiCheckCircleOutline"
          :disabled="store.toggle.busy || !canEnable"
          @click="store.toggle.run(selectedIds, true)"
        >
          {{ $t('common.enable') }}
        </v-btn>
        <v-btn
          :prepend-icon="mdiCancel"
          :disabled="store.toggle.busy || !canDisable"
          @click="store.toggle.run(selectedIds, false)"
        >
          {{ $t('common.disable') }}
        </v-btn>
        <ConfirmingButton
          color="error"
          :prepend-icon="mdiDeleteOutline"
          :title="$t('routing.routes.remove.title_selected', removeParams)"
          :message="$t('routing.routes.remove.message_selected', removeParams)"
          :confirm-label="$t('common.remove')"
          :loading="store.removeMany.busy"
          @confirm="removeSelected"
        >
          {{ $t('common.remove') }}
        </ConfirmingButton>
      </BulkSelectionActions>

      <template #add>
        <AddButton :to="`${routingPaths.staticRoutes}/create`">
          {{ $t('routing.routes.add') }}
        </AddButton>
      </template>
    </TableContainer>
  </TabPage>
</template>
