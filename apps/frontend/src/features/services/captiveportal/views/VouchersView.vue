<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { useTranslation } from 'i18next-vue'
import { BLink } from 'bootstrap-vue-next'
import ConfirmingButton from '@/features/app/components/ConfirmingButton.vue'
import ManageBar from '@/features/app/components/ManageBar.vue'
import SelectableList from '@/features/app/components/selection/SelectableList.vue'
import SelectAll from '@/features/app/components/selection/SelectAll.vue'
import SelectItem from '@/features/app/components/selection/SelectItem.vue'
import DangerZoneSection from '@/features/app/components/DangerZoneSection.vue'
import OptionSelect from '@/features/app/components/form/OptionSelect.vue'
import SearchField from '@/features/app/components/form/SearchField.vue'
import AddButton from '@/features/app/components/table/AddButton.vue'
import DataTable from '@/features/app/components/table/LegacyDataTable.vue'
import EmptyState from '@/features/app/components/table/EmptyState.vue'
import RowLink from '@/features/app/components/table/RowLink.vue'
import StatusDot from '@/features/app/components/table/StatusDot.vue'
import TableContainer from '@/features/app/components/table/TableContainer.vue'
import TableToolbar from '@/features/app/components/table/TableToolbar.vue'
import { useDataTable, type DataColumn } from '@/features/app/components/table/useDataTable'
import ActionError from '@/features/app/components/ActionError.vue'
import { formatDateTime } from '@/lib/format'
import { selectionSlice } from '@/store/slices'
import { settingsPaths } from '@/features/settings/paths'
import ServicePage from '../../components/ServicePage.vue'
import { createPath, editPath, servicesPaths } from '../../paths'
import VoucherStateText from '../components/VoucherStateText.vue'
import { useCaptivePortalServiceStore } from '../stores/service'
import { useCaptivePortalVouchersStore, type Voucher } from '../stores/vouchers'
import { stateStatus } from '../voucherState'

/**
 * The vouchers of a voucher server, every group at once: sorted, paged,
 * searched and filtered by group. A chosen group can lose its expired
 * vouchers, or be removed.
 */
const store = useCaptivePortalVouchersStore()
const { control } = useCaptivePortalServiceStore()
const { t } = useTranslation()
onMounted(() => void store.list.load())

const search = ref('')
const group = ref('')
// A group that is gone (removed, or its last voucher dropped) is no longer chosen.
watch(
  () => store.groups,
  (groups) => {
    if (group.value && !groups.includes(group.value)) group.value = ''
  }
)

const groupOptions = computed(() => [
  { value: '', label: t('services.captive_portal.vouchers.all_groups') },
  ...store.groups.map((name) => ({ value: name, label: name })),
])
const providerOptions = computed(() =>
  (store.providers.data ?? []).map((name) => ({ value: name, label: name }))
)
const provider = computed({
  get: () => store.provider,
  set: (name: string) => store.choose(name),
})
const noProviders = computed(() => store.providers.data?.length === 0)

const needle = computed(() => search.value.trim().toLowerCase())
const rows = computed(() =>
  store.list.rows.filter(
    (row) =>
      (!group.value || row.group === group.value) &&
      [row.id, row.group].some((text) => text.toLowerCase().includes(needle.value))
  )
)

const stateText = (voucher: Voucher) =>
  voucher.state === 'valid'
    ? t('services.captive_portal.vouchers.states.valid')
    : voucher.state === 'expired'
      ? t('services.captive_portal.vouchers.states.expired')
      : t('services.captive_portal.vouchers.states.unused')
const time = (value: number) => (value ? formatDateTime(value) : '–')

const columns = computed((): DataColumn<Voucher>[] => [
  {
    id: 'voucher',
    label: t('services.captive_portal.vouchers.columns.voucher'),
    value: (row) => row.id,
    fixed: true,
  },
  {
    id: 'group',
    label: t('services.captive_portal.vouchers.columns.group'),
    value: (row) => row.group,
  },
  {
    id: 'valid_from',
    label: t('services.captive_portal.vouchers.columns.valid_from'),
    value: (row) => row.from,
  },
  {
    id: 'valid_to',
    label: t('services.captive_portal.vouchers.columns.valid_to'),
    value: (row) => row.to,
  },
  {
    id: 'expires',
    label: t('services.captive_portal.vouchers.columns.expires'),
    // Vouchers that never expire sort last.
    value: (row) => row.expires || Number.MAX_SAFE_INTEGER,
  },
  { id: 'state', label: t('services.captive_portal.vouchers.columns.state'), value: stateText },
])
const table = useDataTable({ rows, columns, rowKey: (row) => row.id })

const filtered = computed(() => search.value !== '' || group.value !== '')

/**
 * Expiring several vouchers at once, as upstream's "Expire selected vouchers":
 * the vouchers shown that can still be used.
 */
const selection = selectionSlice(
  () => rows.value.filter((row) => row.state !== 'expired'),
  (row: Voucher) => row.id
)
const managing = computed(() => selection.managing)
async function expireSelected() {
  const ids = selection.rows.map((row) => row.id)
  if (await store.expireMany.run(ids)) selection.stop()
}

/** Drops the expired vouchers of the chosen group, or of every group. */
async function dropExpired() {
  for (const name of group.value ? [group.value] : store.groups) {
    if (!(await store.dropExpired.run(name))) return
  }
}
</script>

<template>
  <ServicePage
    page="captivePortal"
    :control="control"
    :error="store.list.error ?? store.providers.error"
    :retry="store.list.load"
  >
    <TableContainer :empty="store.list.empty">
      <template #empty>
        <template v-if="noProviders">
          {{ $t('services.captive_portal.vouchers.no_providers') }}
          <BLink :to="settingsPaths.authenticationServers">{{
            $t('services.captive_portal.vouchers.servers_link')
          }}</BLink>
        </template>
        <template v-else>{{ $t('services.captive_portal.vouchers.empty') }}</template>
      </template>
      <template #toolbar>
        <TableToolbar
          :table="table"
          refreshable
          :loading="store.list.loading"
          @refresh="store.list.load()"
        >
          <SearchField v-model="search" />
          <template v-if="providerOptions.length > 1">
            <label
              for="captive-portal-vouchers-provider"
              class="d-sr-only"
              >{{ $t('services.captive_portal.vouchers.provider') }}</label
            >
            <OptionSelect
              id="captive-portal-vouchers-provider"
              v-model="provider"
              :options="providerOptions"
              small
            />
          </template>
          <label
            for="captive-portal-vouchers-group"
            class="d-sr-only"
            >{{ $t('services.captive_portal.vouchers.columns.group') }}</label
          >
          <OptionSelect
            id="captive-portal-vouchers-group"
            v-model="group"
            :options="groupOptions"
            small
          />
        </TableToolbar>
      </template>
      <ActionError :action="store.dropExpired" />
      <ActionError :action="store.expireMany" />
      <SelectableList
        v-slot="{ checkboxId, toggle }"
        :selection="selection"
        id-prefix="captive-portal-voucher"
      >
        <DataTable
          :table="table"
          :caption="$t('services.captive_portal.vouchers.caption')"
          :to="
            managing ? undefined : (row) => editPath(servicesPaths.captivePortalVouchers, row.id)
          "
          :on-row-click="
            managing ? (row) => (row.state === 'expired' ? undefined : toggle(row.id)) : undefined
          "
          :loading="store.list.loading"
        >
          <template
            v-if="managing"
            #headStart
          >
            <th
              scope="col"
              class="select-col"
            >
              <SelectAll :label="$t('services.captive_portal.vouchers.select_all')" />
            </th>
          </template>
          <template
            v-if="managing"
            #rowStart="{ row }"
          >
            <td class="select-col">
              <SelectItem
                v-if="row.state !== 'expired'"
                :item="row.id"
              />
            </td>
          </template>
          <template #cell="{ id, row, to }">
            <th
              v-if="id === 'voucher'"
              scope="row"
            >
              <StatusDot :status="stateStatus(row.state)" />
              <label
                v-if="managing && row.state !== 'expired'"
                :for="checkboxId(row.id)"
                class="mb-0"
                >{{ row.id }}</label
              >
              <RowLink
                v-else
                :to="to"
                >{{ row.id }}</RowLink
              >
            </th>
            <td v-else-if="id === 'group'">{{ row.group }}</td>
            <td v-else-if="id === 'valid_from'">{{ time(row.from) }}</td>
            <td v-else-if="id === 'valid_to'">{{ time(row.to) }}</td>
            <td v-else-if="id === 'expires'">
              {{
                row.expires
                  ? formatDateTime(row.expires)
                  : $t('services.captive_portal.vouchers.never')
              }}
            </td>
            <td v-else><VoucherStateText :state="row.state" /></td>
          </template>
          <template #empty>
            <EmptyState
              v-if="filtered"
              :text="$t('services.common.no_matches')"
            />
          </template>
        </DataTable>
      </SelectableList>
      <ManageBar
        :managing="managing"
        :selected-count="selection.rows.length"
        @manage="selection.start()"
        @done="selection.stop()"
      >
        <template #actions>
          <ConfirmingButton
            variant="text"
            size="small"
            class="pa-0 text-error"
            :title="$t('services.captive_portal.vouchers.expire_selected.title')"
            :message="
              $t('services.captive_portal.vouchers.expire_selected.message', {
                count: selection.rows.length,
              })
            "
            :confirm-label="$t('services.captive_portal.vouchers.expire_selected.label')"
            :loading="store.expireMany.busy"
            @confirm="expireSelected"
          >
            {{ $t('services.captive_portal.vouchers.expire_selected.label') }}
          </ConfirmingButton>
        </template>
      </ManageBar>
      <template
        v-if="!noProviders"
        #add
      >
        <AddButton :to="createPath(servicesPaths.captivePortalVouchers)">
          {{ $t('services.captive_portal.vouchers.add') }}
        </AddButton>
      </template>
      <template
        v-if="store.list.rows.some((row) => row.state === 'expired')"
        #actions
      >
        <ConfirmingButton
          variant="outlined"
          :title="$t('services.captive_portal.vouchers.drop_expired.title')"
          :message="
            group
              ? $t('services.captive_portal.vouchers.drop_expired.message_group', { group })
              : $t('services.captive_portal.vouchers.drop_expired.message_all')
          "
          :confirm-label="$t('services.captive_portal.vouchers.drop_expired.label')"
          :loading="store.dropExpired.busy"
          @confirm="dropExpired"
        >
          {{ $t('services.captive_portal.vouchers.drop_expired.label') }}
        </ConfirmingButton>
      </template>
    </TableContainer>

    <DangerZoneSection
      v-if="group"
      class="mt-3"
      aria-labelledby="captive-portal-vouchers-danger"
    >
      <h2
        id="captive-portal-vouchers-danger"
        class="text-body-large font-weight-semibold mb-3"
      >
        {{ $t('services.common.danger_zone') }}
      </h2>
      <ActionError :action="store.dropGroup" />
      <div>
        <ConfirmingButton
          color="error"
          variant="flat"
          size="small"
          :title="$t('services.captive_portal.vouchers.drop_group.title')"
          :message="$t('services.captive_portal.vouchers.drop_group.message', { group })"
          :confirm-label="$t('services.captive_portal.vouchers.drop_group.label')"
          :loading="store.dropGroup.busy"
          @confirm="store.dropGroup.run(group)"
        >
          {{ $t('services.captive_portal.vouchers.drop_group.label') }}
        </ConfirmingButton>
      </div>
    </DangerZoneSection>
  </ServicePage>
</template>
