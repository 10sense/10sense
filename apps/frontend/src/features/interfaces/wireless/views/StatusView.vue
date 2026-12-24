<script setup lang="ts">
import { computed, onMounted, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useTranslation } from 'i18next-vue'
import type { WirelessNetwork, WirelessStation } from '@shared/zod/interfaces/wireless.dto'
import ActionError from '@/features/app/components/ActionError.vue'
import CopyableLabel from '@/features/app/components/CopyableLabel.vue'
import StateNotice from '@/features/app/components/StateNotice.vue'
import TabPage from '@/features/app/components/TabPage.vue'
import HelpTip from '@/features/app/components/form/HelpTip.vue'
import OptionSelect from '@/features/app/components/form/OptionSelect.vue'
import DataTable from '@/features/app/components/table/DataTable.vue'
import TableContainer from '@/features/app/components/table/TableContainer.vue'
import TableToolbar from '@/features/app/components/table/TableToolbar.vue'
import { useColumns, type DataColumn } from '@/features/app/components/table/useColumns'
import { interfacesPaths } from '../../paths'
import { useWirelessStore } from '../../devices/stores/wireless'
import { useWirelessStatusStore } from '../stores/wirelessStatus'

/**
 * The legacy status_wireless.php: the networks near a wireless device
 * (`?device=`) and the stations connected to it.
 */
const store = useWirelessStatusStore()
const route = useRoute()
const router = useRouter()
const { t } = useTranslation()
onMounted(() => void store.devices.load())

/** The device in the URL, else the first one. */
const selected = computed(() => {
  const devices = store.devices.data ?? []
  return devices.find(({ device }) => device === route.query.device) ?? devices[0]
})
const device = computed(() => selected.value?.device)
watch(
  device,
  (name) => {
    if (name !== undefined) void store.show(name)
  },
  { immediate: true }
)
function pick(name: string) {
  void router.replace({ query: { ...route.query, device: name } })
}

const deviceOptions = computed(() =>
  (store.devices.data ?? []).map(({ device, label }) => ({
    value: device,
    label: `${device} · ${label ?? t('interfaces.wireless.status.not_assigned')}`,
  }))
)

async function refresh() {
  await store.devices.load()
  if (device.value !== undefined) await store.show(device.value)
}

// The page's Apply is the devices' store's, also when only this tab was opened.
const { apply } = useWirelessStore()
watch(
  () => apply.pending,
  (pending) => {
    if (!pending) void refresh()
  }
)

const mode = computed(() => selected.value?.mode ?? 'bss')
const status = computed(() => store.status.data)

const networkColumns = computed((): DataColumn<WirelessNetwork>[] => [
  {
    key: 'ssid',
    title: t('interfaces.wireless.status.networks.columns.ssid'),
    rowHeader: true,
    cellProps: { class: 'text-break' },
  },
  {
    key: 'bssid',
    title: t('interfaces.wireless.status.networks.columns.bssid'),
    cellProps: { class: 'text-mono' },
  },
  { key: 'channel', title: t('interfaces.wireless.status.networks.columns.channel') },
  { key: 'rate', title: t('interfaces.wireless.status.networks.columns.rate') },
  { key: 'signal', title: t('interfaces.wireless.status.networks.columns.signal') },
  { key: 'noise', title: t('interfaces.wireless.status.networks.columns.noise') },
  {
    key: 'interval',
    title: t('interfaces.wireless.status.networks.columns.interval'),
    hidden: true,
  },
  { key: 'caps', title: t('interfaces.wireless.status.networks.columns.caps'), hidden: true },
])
const networks = useColumns(networkColumns)

/** The lines of the capabilities' help (`E: …`) for the letters a network has. */
const capsHelp = (caps: string) =>
  t('interfaces.wireless.status.networks.caps_help')
    .split('\n')
    .filter((line) => caps.includes(line.charAt(0)))
    .join('\n')

const stationColumns = computed((): DataColumn<WirelessStation>[] => [
  {
    key: 'address',
    title: t('interfaces.wireless.status.stations.columns.address'),
    rowHeader: true,
    cellProps: { class: 'text-mono' },
  },
  { key: 'aid', title: t('interfaces.wireless.status.stations.columns.aid'), hidden: true },
  { key: 'channel', title: t('interfaces.wireless.status.stations.columns.channel') },
  { key: 'rate', title: t('interfaces.wireless.status.stations.columns.rate') },
  { key: 'signal', title: t('interfaces.wireless.status.stations.columns.signal') },
  { key: 'idle', title: t('interfaces.wireless.status.stations.columns.idle') },
  { key: 'caps', title: t('interfaces.wireless.status.stations.columns.caps'), hidden: true },
  { key: 'flags', title: t('interfaces.wireless.status.stations.columns.flags') },
])
const stations = useColumns(stationColumns)
</script>

<template>
  <TabPage
    :error="store.devices.error ?? store.status.error"
    :retry="refresh"
  >
    <StateNotice
      v-if="store.devices.data?.length === 0"
      state="empty"
      :message="$t('interfaces.wireless.status.no_devices')"
    >
      <template #actions>
        <v-btn
          size="small"
          :to="interfacesPaths.wirelessDevices"
        >
          {{ $t('interfaces.wireless.status.go_to_devices') }}
        </v-btn>
      </template>
    </StateNotice>
    <template v-else-if="device !== undefined">
      <h2
        v-if="!status || status.present"
        class="text-title-medium mb-2"
      >
        {{
          $t('interfaces.wireless.status.networks.title', {
            total: status?.networks.length ?? 0,
          })
        }}
      </h2>
      <!-- Above the container, not in its `toolbar`, which goes with an empty list: another
           device can still be chosen then, and scanned with. -->
      <TableToolbar
        :table="status?.networks.length ? networks : undefined"
        refreshable
        :loading="store.devices.loading || store.status.loading"
        @refresh="refresh"
      >
        <label
          for="wireless-status-device"
          class="d-sr-only"
          >{{ $t('interfaces.wireless.status.device') }}</label
        >
        <OptionSelect
          id="wireless-status-device"
          :model-value="device"
          :options="deviceOptions"
          small
          @update:model-value="pick"
        />
        <v-chip class="text-medium-emphasis">{{
          $t(`interfaces.wireless.status.modes.${mode}`)
        }}</v-chip>
        <template #tools>
          <v-btn
            v-if="status?.present"
            :loading="store.rescan.busy"
            variant="text"
            :aria-label="
              store.rescan.busy
                ? $t('interfaces.wireless.status.scanning')
                : $t('interfaces.wireless.status.rescan')
            "
            @click="store.rescan.run(device)"
          >
            {{ $t('interfaces.wireless.status.rescan') }}
          </v-btn>
        </template>
      </TableToolbar>
      <ActionError :action="store.rescan" />

      <StateNotice
        v-if="status && !status.present"
        state="empty"
        :message="$t('interfaces.wireless.status.not_applied', { device })"
      />
      <template v-else>
        <TableContainer :empty="status ? status.networks.length === 0 : null">
          <template #empty>{{ $t('interfaces.wireless.status.networks.empty') }}</template>
          <DataTable
            :headers="networks.headers"
            :items="status?.networks ?? []"
            item-value="bssid"
            :caption="$t('interfaces.wireless.status.networks.caption')"
            :loading="store.status.loading || store.rescan.busy"
            virtual
          >
            <template #item.ssid="{ item }">
              <span
                v-if="item.ssid === ''"
                class="text-medium-emphasis"
                >{{ $t('interfaces.wireless.status.networks.hidden') }}</span
              >
              <template v-else>
                <CopyableLabel>{{ item.ssid }}</CopyableLabel>
              </template>
              <v-tooltip
                v-if="item.caps !== ''"
                :text="capsHelp(item.caps)"
                :disabled="capsHelp(item.caps) === ''"
                location="top"
                content-class="text-pre-line"
              >
                <template #activator="{ props: activator }">
                  <v-chip
                    v-bind="activator"
                    class="px-4 ml-2 text-body-small"
                    color="info"
                    tabindex="0"
                    >{{ item.caps }}</v-chip
                  >
                </template>
              </v-tooltip>
            </template>
            <template #item.bssid="{ item }">
              <CopyableLabel>{{ item.bssid }}</CopyableLabel>
            </template>
            <template #item.rate="{ item }">{{
              $t('interfaces.wireless.status.units.rate', { value: item.rate })
            }}</template>
            <template #item.signal="{ item }">{{
              $t('interfaces.wireless.status.units.signal', { value: item.signal })
            }}</template>
            <template #item.noise="{ item }">{{
              $t('interfaces.wireless.status.units.signal', { value: item.noise })
            }}</template>
            <template #item.interval="{ item }">{{
              $t('interfaces.wireless.status.units.interval', { value: item.interval })
            }}</template>
          </DataTable>
        </TableContainer>

        <h2 class="d-flex align-center ga-1 text-title-medium mt-6 mb-2">
          {{
            $t(`interfaces.wireless.status.stations.title.${mode}`, {
              total: status?.stations.length ?? 0,
            })
          }}
          <HelpTip
            id="wireless-status-flags"
            :label="$t('interfaces.wireless.status.stations.flags_label')"
            :text="$t('interfaces.wireless.status.stations.flags_help')"
          />
        </h2>
        <TableContainer :empty="status ? status.stations.length === 0 : null">
          <template #empty>{{ $t(`interfaces.wireless.status.stations.empty.${mode}`) }}</template>
          <template #toolbar><TableToolbar :table="stations" /></template>
          <DataTable
            :headers="stations.headers"
            :items="status?.stations ?? []"
            item-value="address"
            :caption="$t('interfaces.wireless.status.stations.caption')"
            :loading="store.status.loading"
            virtual
          >
            <template #item.address="{ item }">
              <CopyableLabel>{{ item.address }}</CopyableLabel>
            </template>
            <template #item.rate="{ item }">{{
              $t('interfaces.wireless.status.units.rate', { value: item.rate })
            }}</template>
            <template #item.signal="{ item }">{{
              $t('interfaces.wireless.status.units.snr', { value: item.signal })
            }}</template>
            <template #item.idle="{ item }">{{
              $t('interfaces.wireless.status.units.seconds', { value: item.idle })
            }}</template>
          </DataTable>
        </TableContainer>
      </template>
    </template>
  </TabPage>
</template>
