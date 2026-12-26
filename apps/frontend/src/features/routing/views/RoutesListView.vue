<script setup lang="ts">
import { computed, onMounted } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useTranslation } from 'i18next-vue'
import ConfirmPopover from '@/features/app/components/ConfirmPopover.vue'
import ManageBar from '@/features/app/components/ManageBar.vue'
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
import TabPage from '@/features/app/components/TabPage.vue'
import { routingPaths } from '../paths'
import {
  routeLabel,
  useStaticRoutesStore,
  type RouteFamily,
  type StaticRoute,
} from '../stores/staticRoutes'

/** The static routes, filtered by address family; manage mode enables, disables or removes several. */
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

const managing = computed(() => store.selection.managing)
const selected = computed(() => store.selection.rows)
/** Enable only when every selected route is disabled. */
const selectionDisabled = computed(
  () => selected.value.length > 0 && selected.value.every((r) => r.disabled)
)

// One message for one or several routes: the plural is the catalog's business.
const removeParams = computed(() => ({
  count: selected.value.length,
  name: selected.value[0] ? routeLabel(selected.value[0]) : '',
}))

function toggleSelected() {
  void store.toggle.run(
    selected.value.map((r) => r.id),
    selectionDisabled.value
  )
}

async function removeSelected() {
  await store.removeMany.run(selected.value.map((r) => r.id))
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
        v-model:selected="store.selection.ids"
        :headers="table.headers"
        :items="store.filtered"
        item-value="id"
        :caption="$t('routing.routes.caption')"
        :to="managing ? undefined : detailPath"
        :selecting="managing"
        select-strategy="all"
        :row-enabled="(r) => !r.disabled"
        :loading="store.list.loading"
      >
        <template #item.network="{ item: row, to }">
          <RowLink
            :to="managing ? undefined : to"
            :enabled="!row.disabled"
          >
            {{ row.network }}
          </RowLink>
        </template>
      </DataTable>

      <ManageBar
        :managing="managing"
        :selected-count="selected.length"
        @manage="store.selection.start()"
        @done="store.selection.stop()"
      >
        <template #actions>
          <v-btn
            variant="text"
            size="small"
            class="pa-0"
            :disabled="store.toggle.busy"
            @click="toggleSelected"
          >
            {{ selectionDisabled ? $t('common.enable') : $t('common.disable') }}
          </v-btn>
          <ConfirmPopover
            :title="t('routing.routes.remove.title_selected', removeParams)"
            :message="t('routing.routes.remove.message_selected', removeParams)"
            @confirm="removeSelected"
          >
            <template #target="{ triggerAttrs }">
              <v-btn
                variant="text"
                size="small"
                class="pa-0 text-error"
                :disabled="store.removeMany.busy"
                v-bind="triggerAttrs"
              >
                {{ $t('common.remove') }}
              </v-btn>
            </template>
          </ConfirmPopover>
        </template>
      </ManageBar>

      <template #add>
        <AddButton :to="`${routingPaths.staticRoutes}/create`">
          {{ $t('routing.routes.add') }}
        </AddButton>
      </template>
    </TableContainer>
  </TabPage>
</template>
