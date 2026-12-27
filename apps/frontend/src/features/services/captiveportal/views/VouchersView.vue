<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { useTranslation } from 'i18next-vue'
import { mdiClose, mdiDelete } from '@mdi/js'
import ConfirmingButton from '@/features/app/components/ConfirmingButton.vue'
import ManageBar from '@/features/app/components/ManageBar.vue'
import DangerZoneSection from '@/features/app/components/DangerZoneSection.vue'
import RelativeTime from '@/features/app/components/RelativeTime.vue'
import OptionSelect from '@/features/app/components/form/OptionSelect.vue'
import SearchField from '@/features/app/components/form/SearchField.vue'
import AddButton from '@/features/app/components/table/AddButton.vue'
import DataTable from '@/features/app/components/table/DataTable.vue'
import RowLink from '@/features/app/components/table/RowLink.vue'
import StatusDot from '@/features/app/components/table/StatusDot.vue'
import TableContainer from '@/features/app/components/table/TableContainer.vue'
import TableToolbar from '@/features/app/components/table/TableToolbar.vue'
import { useColumns, type DataColumn } from '@/features/app/components/table/useColumns'
import ActionError from '@/features/app/components/ActionError.vue'
import { formatDateTime } from '@/lib/format'
import { selectionSlice } from '@/store/slices'
import { settingsPaths } from '@/features/settings/paths'
import TabPage from '@/features/app/components/TabPage.vue'
import { createPath, editPath, servicesPaths } from '../../paths'
import VoucherStateText from '../components/VoucherStateText.vue'
import { useCaptivePortalVouchersStore, type Voucher } from '../stores/vouchers'
import { stateStatus } from '../voucherState'

/**
 * The vouchers of a voucher server, every group at once: sorted, paged,
 * searched and filtered by group. A chosen group can lose its expired
 * vouchers, or be removed.
 */
const store = useCaptivePortalVouchersStore()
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
    key: 'voucher',
    title: t('services.captive_portal.vouchers.columns.voucher'),
    value: (row) => row.id,
    rowHeader: true,
  },
  {
    key: 'group',
    title: t('services.captive_portal.vouchers.columns.group'),
  },
  {
    key: 'valid_from',
    title: t('services.captive_portal.vouchers.columns.valid_from'),
    value: (row) => row.from,
  },
  {
    key: 'valid_to',
    title: t('services.captive_portal.vouchers.columns.valid_to'),
    value: (row) => row.to,
  },
  {
    key: 'expires',
    title: t('services.captive_portal.vouchers.columns.expires'),
    // Vouchers that never expire sort last.
    value: (row) => row.expires || Number.MAX_SAFE_INTEGER,
  },
  { key: 'state', title: t('services.captive_portal.vouchers.columns.state'), value: stateText },
  {
    key: 'actions',
    title: t('services.captive_portal.vouchers.columns.actions'),
    value: () => '',
    sortable: false,
    align: 'end',
  },
])
const table = useColumns(columns)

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
  // Each drop reloads the list, which may then be another server's.
  const server = store.listed
  for (const name of group.value ? [group.value] : store.groups) {
    if (!(await store.dropExpired.run(name, server))) return
  }
}
</script>

<template>
  <TabPage>
    <TableContainer
      :error="store.list.error"
      :empty="store.list.empty"
    >
      <template #empty>
        <template v-if="noProviders">
          {{ $t('services.captive_portal.vouchers.no_providers') }}
          <router-link :to="settingsPaths.authenticationServers">{{
            $t('services.captive_portal.vouchers.servers_link')
          }}</router-link>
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
      <ActionError :action="store.expire" />
      <DataTable
        v-model:selected="selection.ids"
        :headers="table.headers"
        :items="rows"
        item-value="id"
        :caption="$t('services.captive_portal.vouchers.caption')"
        :to="managing ? undefined : (row) => editPath(servicesPaths.captivePortalVouchers, row.id)"
        :selecting="managing"
        :item-selectable="(row: Voucher) => row.state !== 'expired'"
        :loading="store.list.loading"
      >
        <template #item.voucher="{ item: row, to }">
          <StatusDot :status="stateStatus(row.state)" />
          <RowLink :to="managing ? undefined : to">{{ row.id }}</RowLink>
        </template>
        <template #item.valid_from="{ item: row }">
          {{ time(row.from) }}
        </template>
        <template #item.valid_to="{ item: row }">
          {{ time(row.to) }}
        </template>
        <template #item.expires="{ item: row }">
          <RelativeTime
            v-if="row.expires"
            :time="row.expires"
          />
          <template v-else>{{ $t('services.captive_portal.vouchers.never') }}</template>
        </template>
        <template #item.state="{ item: row }">
          <VoucherStateText :state="row.state" />
        </template>
        <!-- The firewall cannot delete a single voucher, only expire it. -->
        <template #item.actions="{ item: row }">
          <v-tooltip
            v-if="row.state !== 'expired'"
            :text="$t('services.captive_portal.vouchers.expire.label')"
          >
            <template #activator="{ props: tooltip }">
              <ConfirmingButton
                v-bind="tooltip"
                icon
                variant="text"
                size="small"
                :aria-label="
                  $t('services.captive_portal.vouchers.expire.label_one', { id: row.id })
                "
                :title="$t('services.captive_portal.vouchers.expire.title')"
                :message="$t('services.captive_portal.vouchers.expire.message')"
                :confirm-label="$t('services.captive_portal.vouchers.expire.label')"
                :loading="store.expire.running === row.id"
                :disabled="store.expire.busy || managing"
                @confirm="store.expire.run(row.id)"
              >
                <v-icon
                  :icon="mdiClose"
                  aria-hidden="true"
                />
              </ConfirmingButton>
            </template>
          </v-tooltip>
        </template>
      </DataTable>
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
          variant="text"
          :prepend-icon="mdiDelete"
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
      :title="$t('services.common.danger_zone')"
    >
      <ActionError :action="store.dropGroup" />
      <template #actions>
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
      </template>
    </DangerZoneSection>
  </TabPage>
</template>
