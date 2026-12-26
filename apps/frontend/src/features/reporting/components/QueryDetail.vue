<script setup lang="ts">
import { computed } from 'vue'
import { useTranslation } from 'i18next-vue'
import RecordDrawer from '@/features/app/components/record/RecordDrawer.vue'
import CopyableLabel from '@/features/app/components/CopyableLabel.vue'
import { addressContext } from '@/features/app/addressContext'
import IpAddressLabel from '@/features/app/components/IpAddressLabel.vue'
import RelativeTime from '@/features/app/components/RelativeTime.vue'
import { formatDateTime, formatNumber } from '@/lib/format'
import { reportingPaths } from '../paths'
import { useUnboundOverviewStore } from '../stores/unboundOverview'
import { useUnboundQueriesStore } from '../stores/unboundQueries'
import QueryQuickAction from './QueryQuickAction.vue'
import FactItem from '@/features/app/components/facts/FactItem.vue'
import FactList from '@/features/app/components/facts/FactList.vue'

const props = defineProps<{ id: string }>()
const store = useUnboundQueriesStore()
const overview = useUnboundOverviewStore()
const { t } = useTranslation()

const query = computed(() => store.list.rows.find(({ id }) => id === props.id))
/** The facts after the client and time, two to a row. */
const facts = computed((): [string, string][] => {
  if (!query.value) return []
  const { family, type, action, source, resolveTime, ttl } = query.value
  return [
    [t('reporting.unbound.details.columns.type'), type],
    [t('reporting.unbound.details.columns.family'), family],
    [t('reporting.unbound.details.columns.action'), action],
    [t('reporting.unbound.details.columns.source'), source],
    [t('reporting.unbound.details.columns.return_code'), query.value.returnCode],
    [
      t('reporting.unbound.details.columns.resolve_time'),
      resolveTime === null
        ? ''
        : t('reporting.unbound.details.milliseconds', { value: resolveTime }),
    ],
    [t('reporting.unbound.details.columns.ttl'), ttl === null ? '' : formatNumber(ttl)],
    [t('reporting.unbound.details.columns.dnssec'), query.value.dnssec],
    [t('reporting.unbound.details.columns.blocklist'), query.value.blocklist],
    [t('reporting.unbound.details.columns.policy'), query.value.policy],
  ]
})
</script>

<template>
  <RecordDrawer
    :title="$t('reporting.unbound.details.query.title')"
    :close-to="reportingPaths.unboundDetails"
    :record="query"
    :loaded="store.isLoaded"
    :failed="!!store.list.error || overview.enabled.data === false"
    :denied="store.list.denied"
    :gone-text="$t('reporting.unbound.details.gone')"
  >
    <template #default="{ record: query }">
      <section class="border rounded pa-4 mb-3">
        <h2 class="text-title-large font-weight-semibold text-break mb-3">
          <CopyableLabel>{{ query.domain }}</CopyableLabel>
        </h2>
        <FactList>
          <FactItem :label="$t('reporting.unbound.details.columns.client')">
            <IpAddressLabel
              :address="query.client"
              :context="addressContext('address', { hostname: query.client })"
            />
          </FactItem>
          <!-- The full date and time is what is copied. -->
          <FactItem :label="$t('reporting.unbound.details.columns.time')">
            <CopyableLabel :content="formatDateTime(query.time)"
              ><RelativeTime :time="query.time"
            /></CopyableLabel>
          </FactItem>
          <FactItem
            v-for="[label, value] in facts"
            :key="label"
            :label="label"
            :empty="!value"
          >
            {{ value }}
          </FactItem>
        </FactList>
      </section>
      <QueryQuickAction :query="query" />
    </template>
  </RecordDrawer>
</template>
