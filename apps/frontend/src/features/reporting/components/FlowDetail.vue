<script setup lang="ts">
import { computed, ref } from 'vue'
import CopyableLabel from '@/features/app/components/CopyableLabel.vue'
import { addressContext } from '@/features/app/addressContext'
import IpAddressLabel from '@/features/app/components/IpAddressLabel.vue'
import RelativeTime from '@/features/app/components/RelativeTime.vue'
import RecordDrawer from '@/features/app/components/record/RecordDrawer.vue'
import { formatBytes } from '@/lib/format'
import { useMessage } from '@/lib/useMessage'
import { reportingPaths } from '../paths'
import { useInsightDetailsStore, type Flow } from '../stores/insightDetails'
import FactItem from '@/features/app/components/facts/FactItem.vue'
import FactList from '@/features/app/components/facts/FactList.vue'

const props = defineProps<{ id: string }>()
const store = useInsightDetailsStore()
const { render } = useMessage()

const flow = computed(() => store.list.rows.find(({ id }) => id === props.id))
/** Once they are looked up. */
const names = computed(() =>
  store.names.data?.flowId === props.id ? store.names.data.names : undefined
)

/** The flow whose lookup ran last: a failure is shown on that flow only. */
const triedId = ref<string>()
/** A lookup that failed (not one that found no name). */
const failedError = computed(() =>
  store.names.error && triedId.value === props.id ? store.names.error : undefined
)
function lookUp(flow: Flow) {
  triedId.value = flow.id
  void store.names.load(flow)
}
</script>

<template>
  <RecordDrawer
    :title="$t('reporting.insight.details.flow.title')"
    :close-to="reportingPaths.insightDetails"
    :record="flow"
    :loaded="store.isLoaded"
    :failed="!!store.list.error"
    :denied="store.list.denied"
    :gone-text="$t('reporting.insight.details.gone')"
  >
    <template #default="{ record: flow }">
      <section class="border rounded pa-4 mb-3">
        <h2 class="text-title-large font-weight-semibold text-break mb-3">
          {{ flow.service || $t('reporting.common.other') }}
        </h2>
        <FactList>
          <FactItem
            :label="$t('reporting.insight.details.columns.source')"
            wide
          >
            <IpAddressLabel
              :address="flow.source"
              :context="addressContext('address', { hostname: names?.get(flow.source) })"
            />
            <div v-if="names">
              <CopyableLabel v-if="names.get(flow.source)"
                ><v-status-chip color="success">{{
                  names.get(flow.source)
                }}</v-status-chip></CopyableLabel
              >
              <v-status-chip
                v-else
                color="warning"
                >{{ $t('reporting.insight.details.lookup.no_result') }}</v-status-chip
              >
            </div>
          </FactItem>
          <FactItem
            :label="$t('reporting.insight.details.columns.destination')"
            wide
          >
            <IpAddressLabel
              :address="flow.destination"
              :context="addressContext('address', { hostname: names?.get(flow.destination) })"
            />
            <div v-if="names">
              <CopyableLabel v-if="names.get(flow.destination)"
                ><v-status-chip color="success">{{
                  names.get(flow.destination)
                }}</v-status-chip></CopyableLabel
              >
              <v-status-chip
                v-else
                color="warning"
                >{{ $t('reporting.insight.details.lookup.no_result') }}</v-status-chip
              >
            </div>
          </FactItem>
          <FactItem :label="$t('reporting.insight.details.columns.bytes')">{{
            formatBytes(flow.bytes)
          }}</FactItem>
          <FactItem :label="$t('reporting.insight.details.columns.last_seen')">
            <RelativeTime
              v-if="flow.lastSeen !== null"
              :time="flow.lastSeen"
            />
          </FactItem>
        </FactList>
      </section>
      <v-btn
        v-if="flow.source || flow.destination"
        :color="failedError ? 'warning' : undefined"
        :variant="failedError ? 'flat' : 'tonal'"
        :title="failedError ? render(failedError) : undefined"
        :disabled="store.names.loading || !!failedError"
        :loading="store.names.loading"
        @click="lookUp(flow)"
      >
        {{
          failedError
            ? $t('reporting.insight.details.lookup.failed_label')
            : $t('reporting.insight.details.lookup.label')
        }}
      </v-btn>
    </template>
  </RecordDrawer>
</template>
