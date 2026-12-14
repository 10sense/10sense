<script setup lang="ts">
import { computed, onMounted } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useTranslation } from 'i18next-vue'
import { BButton, BTd, BTh } from 'bootstrap-vue-next'
import ConfirmPopover from '@/features/app/components/ConfirmPopover.vue'
import ManageBar from '@/features/app/components/ManageBar.vue'
import OptionSelect from '@/features/app/components/form/OptionSelect.vue'
import SelectableList from '@/features/app/components/selection/SelectableList.vue'
import SelectAll from '@/features/app/components/selection/SelectAll.vue'
import SelectItem from '@/features/app/components/selection/SelectItem.vue'
import AddButton from '@/features/app/components/table/AddButton.vue'
import ListTable from '@/features/app/components/table/ListTable.vue'
import RowLink from '@/features/app/components/table/RowLink.vue'
import StatusDot from '@/features/app/components/table/StatusDot.vue'
import TableContainer from '@/features/app/components/table/TableContainer.vue'
import TableToolbar from '@/features/app/components/table/TableToolbar.vue'
import type { RowStatus } from '@/features/app/components/table/status'
import ActionError from '@/features/settings/components/common/ActionError.vue'
import { formatList } from '@/lib/format'
import { msg } from '@shared/i18n/message'
import type { Option } from '@shared/zod/common.dto'
import RoutingPage from '../components/RoutingPage.vue'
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

const status = (r: StaticRoute): RowStatus =>
  r.disabled
    ? { severity: 'secondary', label: msg('routing.routes.status.disabled') }
    : { severity: 'success', label: msg('routing.routes.status.enabled') }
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
    await router.push(routingPaths.staticRoutes)
  }
}
</script>

<template>
  <RoutingPage
    page="routes"
    :error="store.list.error"
    :retry="store.list.load"
    :apply="store.apply"
  >
    <TableContainer :empty="store.list.empty">
      <template #empty>{{ $t('routing.routes.empty') }}</template>
      <template #toolbar>
        <TableToolbar>
          <label
            for="route-family"
            class="visually-hidden"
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
      <div
        v-if="store.ecmpEnabled === false && store.sharedNetworks.length > 0"
        class="alert alert-warning"
      >
        {{ $t('routing.routes.ecmp_disabled', { networks: formatList(store.sharedNetworks) }) }}
      </div>
      <ActionError :action="store.toggle" />
      <ActionError :action="store.removeMany" />

      <SelectableList
        v-slot="{ checkboxId, toggle }"
        :selection="store.selection"
        id-prefix="route"
      >
        <ListTable
          :caption="$t('routing.routes.caption')"
          :rows="store.filtered"
          :row-key="(r) => r.id"
          :to="managing ? undefined : detailPath"
          :on-row-click="managing ? (r) => toggle(r.id) : undefined"
          :row-class="(r) => ({ 'is-faded': r.disabled })"
          :loading="store.list.loading"
          :empty-text="store.filtersActive ? $t('services.common.no_matches') : undefined"
        >
          <template #header>
            <BTh
              v-if="managing"
              scope="col"
              class="select-col"
            >
              <SelectAll :label="$t('routing.routes.select_all')" />
            </BTh>
            <BTh scope="col">{{ $t('routing.routes.columns.network') }}</BTh>
            <BTh scope="col">{{ $t('routing.routes.columns.gateway') }}</BTh>
            <BTh scope="col">{{ $t('routing.routes.columns.description') }}</BTh>
          </template>
          <template #row="{ row, to }">
            <BTd
              v-if="managing"
              class="select-col"
            >
              <SelectItem :item="row.id" />
            </BTd>
            <BTh
              scope="row"
              class="text-nowrap"
            >
              <StatusDot :status="status(row)" />
              <label
                v-if="managing"
                :for="checkboxId(row.id)"
                class="mb-0"
              >
                {{ row.network }}
              </label>
              <RowLink
                v-else
                :to="to"
              >
                {{ row.network }}
              </RowLink>
            </BTh>
            <BTd>{{ row.gatewayLabel }}</BTd>
            <BTd>{{ row.description || '–' }}</BTd>
          </template>
        </ListTable>
      </SelectableList>

      <ManageBar
        :managing="managing"
        :selected-count="selected.length"
        @manage="store.selection.start()"
        @done="store.selection.stop()"
      >
        <template #actions>
          <BButton
            variant="link"
            size="sm"
            class="p-0"
            :disabled="store.toggle.busy"
            @click="toggleSelected"
          >
            {{ selectionDisabled ? $t('common.enable') : $t('common.disable') }}
          </BButton>
          <ConfirmPopover
            :title="t('routing.routes.remove.title_selected', removeParams)"
            :message="t('routing.routes.remove.message_selected', removeParams)"
            @confirm="removeSelected"
          >
            <template #target="{ triggerAttrs }">
              <BButton
                variant="link"
                size="sm"
                class="p-0 text-danger"
                :disabled="store.removeMany.busy"
                v-bind="triggerAttrs"
              >
                {{ $t('common.remove') }}
              </BButton>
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
  </RoutingPage>
</template>
