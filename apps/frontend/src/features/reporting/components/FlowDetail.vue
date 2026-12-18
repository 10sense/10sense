<script setup lang="ts">
import { computed, ref } from 'vue'
import CopyableLabel from '@/features/app/components/CopyableLabel.vue'
import RelativeTime from '@/features/app/components/RelativeTime.vue'
import DetailDrawer from '@/features/app/components/DetailDrawer.vue'
import DrawerFooter from '@/features/app/components/DrawerFooter.vue'
import StateNotice from '@/features/app/components/StateNotice.vue'
import { formatBytes } from '@/lib/format'
import { useMessage } from '@/lib/useMessage'
import { reportingPaths } from '../paths'
import { useInsightDetailsStore, type Flow } from '../stores/insightDetails'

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
  <DetailDrawer
    :loading="!flow && !store.isLoaded && !store.list.error"
    :title="$t('reporting.insight.details.flow.title')"
    :close-to="reportingPaths.insightDetails"
  >
    <template v-if="flow">
      <section class="border rounded pa-4 mb-3">
        <h2 class="text-title-large font-weight-semibold text-break mb-3">
          {{ flow.service || $t('reporting.common.other') }}
        </h2>
        <v-row
          tag="dl"
          dense
          class="mb-0"
        >
          <v-col
            tag="div"
            cols="12"
          >
            <dt class="text-body-small font-weight-regular text-medium-emphasis">
              {{ $t('reporting.insight.details.columns.source') }}
            </dt>
            <dd class="mb-0">
              <CopyableLabel>{{ flow.source }}</CopyableLabel>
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
            </dd>
          </v-col>
          <v-col
            tag="div"
            cols="12"
          >
            <dt class="text-body-small font-weight-regular text-medium-emphasis">
              {{ $t('reporting.insight.details.columns.destination') }}
            </dt>
            <dd class="mb-0">
              <CopyableLabel>{{ flow.destination }}</CopyableLabel>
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
            </dd>
          </v-col>
          <v-col
            tag="div"
            cols="6"
          >
            <dt class="text-body-small font-weight-regular text-medium-emphasis">
              {{ $t('reporting.insight.details.columns.bytes') }}
            </dt>
            <dd class="mb-0">{{ formatBytes(flow.bytes) }}</dd>
          </v-col>
          <v-col
            tag="div"
            cols="6"
          >
            <dt class="text-body-small font-weight-regular text-medium-emphasis">
              {{ $t('reporting.insight.details.columns.last_seen') }}
            </dt>
            <dd class="mb-0">
              <RelativeTime
                v-if="flow.lastSeen !== null"
                :time="flow.lastSeen"
              />
            </dd>
          </v-col>
        </v-row>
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
    <StateNotice
      v-else-if="store.isLoaded"
      state="empty"
      :message="$t('reporting.insight.details.gone')"
    />
    <template #footer="{ close }"><DrawerFooter @close="close" /></template>
  </DetailDrawer>
</template>
