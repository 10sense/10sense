<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { useTranslation } from 'i18next-vue'
import {
  mdiHelp,
  mdiInformationOutline,
  mdiPlus,
  mdiSquareOutline,
  mdiSwapHorizontal,
} from '@mdi/js'
import IpAddressLabel from '@/features/app/components/IpAddressLabel.vue'
import AsyncStateFeedback from '@/features/app/components/AsyncStateFeedback.vue'
import EmptyListCard from '@/features/app/components/EmptyListCard.vue'
import PlaceholderCard from '@/features/app/components/PlaceholderCard.vue'
import RefreshButton from '@/features/app/components/RefreshButton.vue'
import LoadErrorNotice from '@/features/app/components/LoadErrorNotice.vue'
import TabPage from '@/features/app/components/TabPage.vue'
import { formatBytes, formatDateTime, formatNumber, formatPercent } from '@/lib/format'
import type { ActivityNode, Traffic } from '../activity'
import { useShaperStatusStore } from '../stores/status'

/**
 * Upstream's Shaper › Status: each pipe dummynet runs, its queues, and on
 * request the rules that feed them and the flows now active, with what
 * passed through each. Refreshed on request.
 */
const { activity } = useShaperStatusStore()
const { t } = useTranslation()
onMounted(() => void activity.load())

const showRules = ref(false)
const showFlows = ref(false)

const icons = {
  pipe: mdiSquareOutline,
  queue: mdiPlus,
  rule: mdiSwapHorizontal,
  unknown: mdiHelp,
} as const
const legend = ['pipe', 'queue', 'rule'] as const

const accessed = (traffic: Traffic | null) =>
  traffic?.accessed ? formatDateTime(traffic.accessed * 1000) : ''

/** The hint after a pipe's bandwidth (its delay) or a queue's weight (its parameters). */
const hint = (node: ActivityNode) =>
  node.params || (node.delay ? t('firewall.shaper.status.delay', { delay: node.delay }) : '')
</script>

<template>
  <TabPage>
    <div class="d-flex flex-wrap justify-end align-center ga-3 mb-3">
      <v-switch
        id="shaper-status-rules"
        v-model="showRules"
        class="mb-0"
        role="switch"
        :label="$t('firewall.shaper.status.show_rules')"
      />
      <v-switch
        id="shaper-status-flows"
        v-model="showFlows"
        class="mb-0"
        role="switch"
        :label="$t('firewall.shaper.status.show_flows')"
      />
      <RefreshButton
        :loading="activity.loading"
        @click="activity.load()"
      />
    </div>
    <LoadErrorNotice :error="activity.error">
      <AsyncStateFeedback
        :loading="activity.loading"
        :has-data="(activity.data?.length ?? 0) > 0"
      >
        <template #placeholder><PlaceholderCard :rows="3" /></template>
        <template #empty>
          <EmptyListCard v-if="activity.data">{{
            $t('firewall.shaper.status.empty')
          }}</EmptyListCard>
        </template>
        <section class="border rounded pa-4 mb-3">
          <v-table class="mb-0">
            <caption class="d-sr-only">
              {{
                $t('firewall.shaper.status.caption')
              }}
            </caption>
            <thead>
              <tr>
                <th scope="col">
                  <span class="d-sr-only">{{ $t('firewall.shaper.status.columns.kind') }}</span>
                </th>
                <th scope="col">{{ $t('firewall.shaper.status.columns.number') }}</th>
                <th scope="col">{{ $t('firewall.shaper.status.columns.description') }}</th>
                <th scope="col">{{ $t('firewall.shaper.status.columns.bandwidth') }}</th>
                <th
                  scope="col"
                  class="text-end"
                >
                  {{ $t('firewall.shaper.status.columns.packets') }}
                </th>
                <th
                  scope="col"
                  class="text-end"
                >
                  {{ $t('firewall.shaper.status.columns.bytes') }}
                </th>
                <th scope="col">{{ $t('firewall.shaper.status.columns.accessed') }}</th>
              </tr>
            </thead>
            <tbody>
              <template
                v-for="node in activity.data"
                :key="node.key"
              >
                <tr :class="{ 'bg-surface-light': node.kind === 'pipe' }">
                  <td>
                    <v-icon
                      :icon="icons[node.kind]"
                      size="small"
                    />
                    <span class="d-sr-only">{{
                      $t(`firewall.shaper.status.kinds.${node.kind}`)
                    }}</span>
                  </td>
                  <td class="text-no-wrap">{{ node.number }}</td>
                  <th
                    scope="row"
                    class="font-weight-regular"
                  >
                    {{ node.description }}
                  </th>
                  <td class="text-no-wrap">
                    {{ node.property }}
                    <v-tooltip
                      v-if="hint(node)"
                      location="top"
                      :text="hint(node)"
                    >
                      <template #activator="{ props: activator }">
                        <v-icon
                          v-bind="activator"
                          :icon="mdiInformationOutline"
                          size="small"
                          tabindex="0"
                          :aria-label="hint(node)"
                        />
                      </template>
                    </v-tooltip>
                  </td>
                  <td class="text-end text-no-wrap">
                    <template v-if="node.traffic">
                      {{ formatNumber(node.traffic.packets) }}
                      <small
                        v-if="node.share"
                        class="text-medium-emphasis"
                        >{{ formatPercent(node.share.packets) }}</small
                      >
                    </template>
                  </td>
                  <td class="text-end text-no-wrap">
                    <template v-if="node.traffic">
                      {{ formatBytes(node.traffic.bytes) }}
                      <small
                        v-if="node.share"
                        class="text-medium-emphasis"
                        >{{ formatPercent(node.share.bytes) }}</small
                      >
                    </template>
                  </td>
                  <td class="text-no-wrap">{{ accessed(node.traffic) }}</td>
                </tr>
                <tr v-if="showFlows && node.flows.length > 0">
                  <td colspan="3" />
                  <td colspan="4">
                    <v-table
                      density="compact"
                      class="mb-0"
                    >
                      <caption class="text-start text-title-small py-2">
                        {{
                          $t('firewall.shaper.status.flows.caption', { number: node.number })
                        }}
                      </caption>
                      <thead>
                        <tr>
                          <th scope="col">{{ $t('firewall.shaper.status.flows.proto') }}</th>
                          <th scope="col">{{ $t('firewall.shaper.status.flows.source') }}</th>
                          <th scope="col">{{ $t('firewall.shaper.status.flows.destination') }}</th>
                          <th
                            scope="col"
                            class="text-end"
                          >
                            {{ $t('firewall.shaper.status.flows.packets') }}
                          </th>
                          <th
                            scope="col"
                            class="text-end"
                          >
                            {{ $t('firewall.shaper.status.flows.bytes') }}
                          </th>
                          <th
                            scope="col"
                            class="text-end"
                          >
                            {{ $t('firewall.shaper.status.flows.dropped_packets') }}
                          </th>
                          <th
                            scope="col"
                            class="text-end"
                          >
                            {{ $t('firewall.shaper.status.flows.dropped_bytes') }}
                          </th>
                        </tr>
                      </thead>
                      <tbody>
                        <tr
                          v-for="(flow, at) in node.flows"
                          :key="at"
                        >
                          <td>{{ flow.Prot }}</td>
                          <td>
                            <IpAddressLabel
                              v-if="flow.Source"
                              :address="flow.Source"
                              :context="{ name: 'address' }"
                            />
                          </td>
                          <td>
                            <IpAddressLabel
                              v-if="flow.Destination"
                              :address="flow.Destination"
                              :context="{ name: 'address' }"
                            />
                          </td>
                          <td class="text-end">{{ formatNumber(flow.pkt) }}</td>
                          <td class="text-end">{{ formatBytes(flow.bytes) }}</td>
                          <td class="text-end">{{ formatNumber(flow.drop_pkt) }}</td>
                          <td class="text-end">{{ formatBytes(flow.drop_bytes) }}</td>
                        </tr>
                      </tbody>
                    </v-table>
                  </td>
                </tr>
                <template v-if="showRules">
                  <tr
                    v-for="rule in node.rules"
                    :key="rule.key"
                  >
                    <td>
                      <v-icon
                        :icon="icons.rule"
                        size="small"
                      />
                      <span class="d-sr-only">{{ $t('firewall.shaper.status.kinds.rule') }}</span>
                    </td>
                    <td />
                    <th
                      scope="row"
                      class="font-weight-regular"
                    >
                      {{ rule.description }}
                    </th>
                    <td />
                    <td class="text-end text-no-wrap">{{ formatNumber(rule.packets) }}</td>
                    <td class="text-end text-no-wrap">{{ formatBytes(rule.bytes) }}</td>
                    <td class="text-no-wrap">{{ accessed(rule) }}</td>
                  </tr>
                </template>
              </template>
            </tbody>
          </v-table>
          <dl
            class="d-flex flex-wrap align-center ga-4 mt-3 text-body-small text-medium-emphasis"
            :aria-label="$t('firewall.shaper.status.legend')"
          >
            <div
              v-for="kind in legend"
              :key="kind"
              class="d-flex align-center ga-1"
            >
              <dt>
                <v-icon
                  :icon="icons[kind]"
                  size="small"
                />
              </dt>
              <dd>{{ $t(`firewall.shaper.status.kinds.${kind}`) }}</dd>
            </div>
          </dl>
        </section>
      </AsyncStateFeedback>
    </LoadErrorNotice>
  </TabPage>
</template>
