<script setup lang="ts">
import { computed, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useTranslation } from 'i18next-vue'
import IpAddressLabel from '@/features/app/components/IpAddressLabel.vue'
import AsyncStateFeedback from '@/features/app/components/AsyncStateFeedback.vue'
import ChartView from '@/features/app/components/charts/ChartView.vue'
import { pie } from '@/features/app/components/charts/presets/pie'
import EmptyListCard from '@/features/app/components/EmptyListCard.vue'
import PlaceholderCard from '@/features/app/components/PlaceholderCard.vue'
import LoadErrorNotice from '@/features/app/components/LoadErrorNotice.vue'
import TabPage from '@/features/app/components/TabPage.vue'
import { isIp } from '@/features/app/validation/net'
import { formatNumber } from '@/lib/format'
import { logCountsSource } from '../adapters/logCounts'
import { logGroupings, useLogOverviewStore, type LogGrouping } from '../stores/overview'

/**
 * Upstream's Firewall › Log Files › Overview: the newest entries of the
 * filter log counted by one field, the most common first, as a donut chart
 * and a table. The field is in the URL (`?group=`), as upstream's tabs are
 * in its hash.
 */
const { counts } = useLogOverviewStore()
const route = useRoute()
const router = useRouter()
const { t } = useTranslation()

const isGrouping = (value: unknown): value is LogGrouping =>
  logGroupings.includes(value as LogGrouping)
const group = computed<LogGrouping>({
  get: () => (isGrouping(route.query.group) ? route.query.group : 'action'),
  set: (value) => void router.replace({ query: { ...route.query, group: value } }),
})
watch(group, (value) => void counts.load(value), { immediate: true })

const title = computed(() => t(`firewall.log_files.overview.groups.${group.value}`))
const option = computed(() => pie(logCountsSource(counts.data ?? [], title.value)))
</script>

<template>
  <TabPage>
    <section class="border rounded pa-4 mb-3">
      <v-tabs
        v-model="group"
        density="compact"
        show-arrows
        class="mb-4"
        :aria-label="$t('firewall.log_files.overview.groupings')"
      >
        <v-tab
          v-for="name in logGroupings"
          :key="name"
          :value="name"
        >
          {{ $t(`firewall.log_files.overview.groups.${name}`) }}
        </v-tab>
      </v-tabs>
      <LoadErrorNotice :error="counts.error">
        <AsyncStateFeedback
          :loading="counts.loading"
          :has-data="(counts.data?.length ?? 0) > 0"
        >
          <template #placeholder><PlaceholderCard :rows="4" /></template>
          <template #empty>
            <EmptyListCard v-if="counts.data">{{
              $t('firewall.log_files.overview.empty')
            }}</EmptyListCard>
          </template>
          <!-- The chart and its numbers side by side, half each; one above the other when narrow. -->
          <v-row>
            <v-col
              cols="12"
              md="6"
            >
              <ChartView
                :label="$t('firewall.log_files.overview.chart', { group: title })"
                :config="option"
                :height="300"
              />
            </v-col>
            <v-col
              cols="12"
              md="6"
            >
              <v-table class="mb-0">
                <caption class="d-sr-only">
                  {{
                    $t('firewall.log_files.overview.caption', { group: title })
                  }}
                </caption>
                <thead>
                  <tr>
                    <th scope="col">{{ title }}</th>
                    <th
                      scope="col"
                      class="text-end"
                    >
                      {{ $t('firewall.log_files.overview.count') }}
                    </th>
                  </tr>
                </thead>
                <tbody>
                  <tr
                    v-for="(row, index) in counts.data"
                    :key="index"
                  >
                    <th
                      scope="row"
                      class="font-weight-regular text-break"
                    >
                      <IpAddressLabel
                        v-if="isIp(row.label)"
                        :address="row.label"
                        :context="{ name: 'address' }"
                      />
                      <template v-else>{{ row.label }}</template>
                    </th>
                    <td class="text-end">{{ formatNumber(row.value) }}</td>
                  </tr>
                </tbody>
              </v-table>
            </v-col>
          </v-row>
        </AsyncStateFeedback>
      </LoadErrorNotice>
    </section>
  </TabPage>
</template>
