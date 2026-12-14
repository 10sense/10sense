<script setup lang="ts">
import { computed, onMounted } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useTranslation } from 'i18next-vue'
import { BBadge, BButton, BTd, BTh } from 'bootstrap-vue-next'
import ConfirmPopover from '@/features/app/components/ConfirmPopover.vue'
import DetailList from '@/features/app/components/DetailList.vue'
import ManageBar from '@/features/app/components/ManageBar.vue'
import InterfaceBadge from '@/features/app/components/interfaces/InterfaceBadge.vue'
import { useNetworkInterfaceColors } from '@/features/app/components/interfaces/useNetworkInterfaceColors'
import SelectableList from '@/features/app/components/selection/SelectableList.vue'
import SelectAll from '@/features/app/components/selection/SelectAll.vue'
import SelectItem from '@/features/app/components/selection/SelectItem.vue'
import AddButton from '@/features/app/components/table/AddButton.vue'
import ListTable from '@/features/app/components/table/ListTable.vue'
import RowCard from '@/features/app/components/table/RowCard.vue'
import RowLink from '@/features/app/components/table/RowLink.vue'
import StatusDot from '@/features/app/components/table/StatusDot.vue'
import TableContainer from '@/features/app/components/table/TableContainer.vue'
import { useRowCard } from '@/features/app/components/table/useRowCard'
import ActionError from '@/features/settings/components/common/ActionError.vue'
import { useMessage } from '@/lib/useMessage'
import RoutingPage from '../components/RoutingPage.vue'
import { routingPaths } from '../paths'
import { useGatewayApplyStore } from '../stores/gatewayApply'
import { useGatewaysStore, type GatewayRow } from '../stores/gateways'

/** The gateways with their monitoring; manage mode enables, disables or removes several. */
const { t } = useTranslation()
const { render } = useMessage()
const route = useRoute()
const router = useRouter()
const store = useGatewaysStore()
const { apply } = useGatewayApplyStore()

onMounted(() => void store.list.load())

useNetworkInterfaceColors(
  computed(() => [...new Set(store.list.rows.map((gw) => gw.interfaceName))].sort())
)

const dash = '–'
/** The labelled details of a gateway's row card. Labels are upstream's. */
const details = (gw: GatewayRow): [string, string][] => [
  [t('routing.gateways.details.status'), render(gw.status)],
  [
    t('routing.gateways.details.default_gateway'),
    gw.active ? t('routing.gateways.details.active') : t('routing.gateways.details.not_active'),
  ],
  [t('routing.gateways.details.upstream'), gw.upstream ? t('common.yes') : t('common.no')],
  [t('routing.gateways.details.rttd'), gw.rttd ?? dash],
]
const detailPath = (gw: GatewayRow) => `${routingPaths.gateways}/edit/${encodeURIComponent(gw.id)}`

// Dynamic and virtual gateways can't be selected, so manage mode lists only
// the others and says how many are left out.
const managing = computed(() => store.selection.managing)
const shown = computed(() => (managing.value ? store.selectable : store.list.rows))
const hiddenCount = computed(() => store.list.rows.length - store.selectable.length)
const card = useRowCard(
  (gw: GatewayRow) => gw.id,
  () => shown.value
)

const selected = computed(() => store.selection.rows)
/** Enable only when every selected gateway is disabled. */
const selectionDisabled = computed(
  () => selected.value.length > 0 && selected.value.every((gw) => gw.disabled)
)

// One message for one or several gateways: the plural is the catalog's business.
const removeParams = computed(() => ({
  count: selected.value.length,
  name: selected.value[0]?.name ?? '',
}))

function toggleSelected() {
  void store.toggle.run(
    selected.value.map((gw) => gw.id),
    selectionDisabled.value
  )
}

async function removeSelected() {
  await store.removeMany.run(selected.value.map((gw) => gw.id))
  // The drawer can't stay open on a gateway that no longer exists.
  const open = route.params.id
  if (typeof open === 'string' && !store.list.rows.some((gw) => gw.id === open)) {
    await router.push(routingPaths.gateways)
  }
}
</script>

<template>
  <RoutingPage
    page="gateways"
    :error="store.list.error"
    :retry="store.list.load"
    :apply="apply"
  >
    <TableContainer :empty="store.list.empty">
      <template #empty>{{ $t('routing.gateways.empty') }}</template>

      <ActionError :action="store.toggle" />
      <ActionError :action="store.removeMany" />

      <SelectableList
        v-slot="{ checkboxId, toggle }"
        :selection="store.selection"
        id-prefix="gateway"
      >
        <ListTable
          :caption="$t('routing.gateways.title')"
          :rows="shown"
          :row-key="(gw) => gw.id"
          :to="managing ? undefined : detailPath"
          :on-row-click="managing ? (gw) => toggle(gw.id) : undefined"
          :row-class="(gw) => ({ 'is-faded': gw.disabled })"
          :row-attrs="card.rowAttrs"
          :loading="store.list.loading"
        >
          <template #header>
            <BTh
              v-if="managing"
              scope="col"
              class="select-col"
            >
              <SelectAll :label="$t('routing.gateways.select_all')" />
            </BTh>
            <BTh scope="col">{{ $t('routing.gateways.columns.name') }}</BTh>
            <BTh scope="col">{{ $t('routing.gateways.columns.interface') }}</BTh>
            <BTh scope="col">{{ $t('routing.gateways.columns.gateway') }}</BTh>
            <BTh
              scope="col"
              class="text-end"
            >
              {{ $t('routing.gateways.columns.priority') }}
            </BTh>
            <BTh
              scope="col"
              class="text-end"
            >
              {{ $t('routing.gateways.columns.rtt') }}
            </BTh>
            <BTh
              scope="col"
              class="text-end"
            >
              {{ $t('routing.gateways.columns.loss') }}
            </BTh>
            <BTh scope="col">{{ $t('routing.gateways.columns.monitor') }}</BTh>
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
              <StatusDot :status="{ severity: row.severity, label: row.status }" />
              <!-- Bold marks the active default gateway (one per address family). -->
              <label
                v-if="managing"
                :for="checkboxId(row.id)"
                class="mb-0"
                :class="row.active ? 'fw-bold' : 'fw-normal'"
              >
                {{ row.name }}
              </label>
              <RowLink
                v-else
                :to="to"
                :class="row.active ? 'fw-bold' : 'fw-normal'"
                :aria-describedby="card.describedBy(row)"
              >
                {{ row.name }}
              </RowLink>
              <BBadge
                v-if="row.protocol"
                variant="secondary"
                class="ms-2"
              >
                {{ row.protocol }}
              </BBadge>
              <span
                v-if="row.active"
                class="visually-hidden"
              >
                {{ $t('routing.gateways.default_gateway_hint') }}
              </span>
            </BTh>
            <BTd><InterfaceBadge :name="row.interfaceName" /></BTd>
            <BTd class="font-monospace">
              {{ row.address ?? $t('routing.gateways.address_dynamic') }}
            </BTd>
            <BTd class="text-end">{{ row.priority || dash }}</BTd>
            <BTd class="text-end text-nowrap">{{ row.rtt ?? dash }}</BTd>
            <BTd class="text-end">{{ row.loss ?? dash }}</BTd>
            <BTd class="font-monospace">{{ row.monitor ?? dash }}</BTd>
          </template>
        </ListTable>
      </SelectableList>
      <RowCard
        v-slot="{ row }"
        :card="card"
      >
        <p class="fw-semibold mb-0">{{ row.name }}</p>
        <p
          v-if="row.description"
          class="mb-0 text-break"
        >
          {{ row.description }}
        </p>
        <hr class="my-2" />
        <DetailList :items="details(row)" />
      </RowCard>

      <p
        v-if="managing && hiddenCount > 0"
        class="text-body-secondary small"
      >
        {{ $t('routing.gateways.hidden_while_managing', { count: hiddenCount }) }}
      </p>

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
            :title="t('routing.gateways.remove.title_selected', removeParams)"
            :message="t('routing.gateways.remove.message_selected', removeParams)"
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
        <AddButton :to="`${routingPaths.gateways}/create`">
          {{ $t('routing.gateways.add') }}
        </AddButton>
      </template>
    </TableContainer>
  </RoutingPage>
</template>
