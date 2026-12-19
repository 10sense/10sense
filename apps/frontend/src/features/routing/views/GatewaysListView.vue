<script setup lang="ts">
import { computed, onMounted } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useTranslation } from 'i18next-vue'
import ConfirmPopover from '@/features/app/components/ConfirmPopover.vue'
import DetailList from '@/features/app/components/facts/DetailList.vue'
import ManageBar from '@/features/app/components/ManageBar.vue'
import InterfaceBadge from '@/features/app/components/interfaces/InterfaceBadge.vue'
import { useNetworkInterfaceColors } from '@/features/app/components/interfaces/useNetworkInterfaceColors'
import AddButton from '@/features/app/components/table/AddButton.vue'
import DataTable from '@/features/app/components/table/DataTable.vue'
import RowCard from '@/features/app/components/table/RowCard.vue'
import RowLink from '@/features/app/components/table/RowLink.vue'
import StatusDot from '@/features/app/components/table/StatusDot.vue'
import TableContainer from '@/features/app/components/table/TableContainer.vue'
import type { DataColumn } from '@/features/app/components/table/useColumns'
import { useRowCard } from '@/features/app/components/table/useRowCard'
import ActionError from '@/features/app/components/ActionError.vue'
import { useMessage } from '@/lib/useMessage'
import TabPage from '@/features/app/components/TabPage.vue'
import { routingPaths } from '../paths'
import { useGatewaysStore, type GatewayRow } from '../stores/gateways'

/** The gateways with their monitoring; manage mode enables, disables or removes several. */
const { t } = useTranslation()
const { render } = useMessage()
const route = useRoute()
const router = useRouter()
const store = useGatewaysStore()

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

const columns = computed((): DataColumn<GatewayRow>[] => [
  {
    key: 'name',
    title: t('routing.gateways.columns.name'),
    rowHeader: true,
    cellProps: { class: 'text-no-wrap' },
  },
  {
    key: 'interface',
    title: t('routing.gateways.columns.interface'),
    value: (gw) => gw.interfaceName,
  },
  {
    key: 'address',
    title: t('routing.gateways.columns.gateway'),
    value: (gw) => gw.address ?? t('routing.gateways.address_dynamic'),
    cellProps: { class: 'text-mono' },
  },
  {
    key: 'priority',
    title: t('routing.gateways.columns.priority'),
    value: (gw) => gw.priority || dash,
    align: 'end',
  },
  {
    key: 'rtt',
    title: t('routing.gateways.columns.rtt'),
    value: (gw) => gw.rtt ?? dash,
    align: 'end',
    cellProps: { class: 'text-no-wrap' },
  },
  {
    key: 'loss',
    title: t('routing.gateways.columns.loss'),
    value: (gw) => gw.loss ?? dash,
    align: 'end',
  },
  {
    key: 'monitor',
    title: t('routing.gateways.columns.monitor'),
    value: (gw) => gw.monitor ?? dash,
    cellProps: { class: 'text-mono' },
  },
])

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
  <TabPage
    :error="store.list.error"
    :retry="store.list.load"
  >
    <TableContainer :empty="store.list.empty">
      <template #empty>{{ $t('routing.gateways.empty') }}</template>

      <ActionError :action="store.toggle" />
      <ActionError :action="store.removeMany" />

      <DataTable
        v-model:selected="store.selection.ids"
        :headers="columns"
        :items="shown"
        item-value="id"
        :caption="$t('routing.gateways.title')"
        :to="detailPath"
        :selecting="managing"
        :row-enabled="(gw) => !gw.disabled"
        :row-selectable="(gw) => !gw.virtual"
        :row-attrs="card.rowAttrs"
        :loading="store.list.loading"
        virtual
      >
        <template #item.name="{ item, to }">
          <StatusDot :status="{ severity: item.severity, label: item.status }" />
          <!-- Bold marks the active default gateway (one per address family). -->
          <RowLink
            :to="managing ? undefined : to"
            :class="item.active ? 'font-weight-bold' : 'font-weight-regular'"
            :aria-describedby="card.describedBy(item)"
          >
            {{ item.name }}
          </RowLink>
          <v-status-chip
            v-if="item.protocol"
            class="ms-2"
          >
            {{ item.protocol }}
          </v-status-chip>
          <span
            v-if="item.active"
            class="d-sr-only"
          >
            {{ $t('routing.gateways.default_gateway_hint') }}
          </span>
        </template>
        <template #item.interface="{ item }">
          <InterfaceBadge :name="item.interfaceName" />
        </template>
      </DataTable>
      <RowCard
        v-slot="{ row }"
        :card="card"
      >
        <p class="font-weight-semibold mb-0">{{ row.name }}</p>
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
        class="text-medium-emphasis text-body-small"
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
            :title="t('routing.gateways.remove.title_selected', removeParams)"
            :message="t('routing.gateways.remove.message_selected', removeParams)"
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
        <AddButton :to="`${routingPaths.gateways}/create`">
          {{ $t('routing.gateways.add') }}
        </AddButton>
      </template>
    </TableContainer>
  </TabPage>
</template>
