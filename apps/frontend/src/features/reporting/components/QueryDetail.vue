<script setup lang="ts">
import { computed } from 'vue'
import { useTranslation } from 'i18next-vue'
import DetailDrawer from '@/features/app/components/DetailDrawer.vue'
import CopyableLabel from '@/features/app/components/CopyableLabel.vue'
import RelativeTime from '@/features/app/components/RelativeTime.vue'
import DrawerFooter from '@/features/app/components/DrawerFooter.vue'
import StateNotice from '@/features/app/components/StateNotice.vue'
import { formatDateTime, formatNumber } from '@/lib/format'
import { reportingPaths } from '../paths'
import { useUnboundOverviewStore } from '../stores/unboundOverview'
import { useUnboundQueriesStore } from '../stores/unboundQueries'
import QueryQuickAction from './QueryQuickAction.vue'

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
  <DetailDrawer
    :loading="!query && !store.isLoaded && !store.list.error && overview.enabled.data !== false"
    :title="$t('reporting.unbound.details.query.title')"
    :close-to="reportingPaths.unboundDetails"
  >
    <template v-if="query">
      <section class="border rounded pa-4 mb-3">
        <h2 class="text-title-large font-weight-semibold text-break mb-3">
          <CopyableLabel>{{ query.domain }}</CopyableLabel>
        </h2>
        <v-row
          tag="dl"
          dense
          class="mb-0"
        >
          <v-col
            tag="div"
            cols="6"
          >
            <dt class="text-body-small font-weight-regular text-medium-emphasis">
              {{ $t('reporting.unbound.details.columns.client') }}
            </dt>
            <dd class="mb-0 text-break">
              <CopyableLabel>{{ query.client }}</CopyableLabel>
            </dd>
          </v-col>
          <v-col
            tag="div"
            cols="6"
          >
            <dt class="text-body-small font-weight-regular text-medium-emphasis">
              {{ $t('reporting.unbound.details.columns.time') }}
            </dt>
            <!-- The full date and time is what is copied. -->
            <dd class="mb-0">
              <CopyableLabel :content="formatDateTime(query.time)"
                ><RelativeTime :time="query.time"
              /></CopyableLabel>
            </dd>
          </v-col>
          <v-col
            tag="div"
            cols="6"
            v-for="[label, value] in facts"
            :key="label"
          >
            <dt class="text-body-small font-weight-regular text-medium-emphasis">{{ label }}</dt>
            <dd
              class="mb-0 text-break"
              :class="{ 'text-disabled': !value }"
            >
              {{ value || '–' }}
            </dd>
          </v-col>
        </v-row>
      </section>
      <QueryQuickAction :query="query" />
    </template>
    <StateNotice
      v-else-if="store.isLoaded"
      state="empty"
      :message="$t('reporting.unbound.details.gone')"
    />
    <template #footer="{ close }"><DrawerFooter @close="close" /></template>
  </DetailDrawer>
</template>
