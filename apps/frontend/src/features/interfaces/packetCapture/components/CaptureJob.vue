<script setup lang="ts">
import { computed, ref, useId, watch } from 'vue'
import { useTranslation } from 'i18next-vue'
import { mdiDownload, mdiPlay, mdiStop } from '@mdi/js'
import ActionError from '@/features/app/components/ActionError.vue'
import DeniedNotice from '@/features/app/components/DeniedNotice.vue'
import RecordDrawer from '@/features/app/components/record/RecordDrawer.vue'
import StateNotice from '@/features/app/components/StateNotice.vue'
import FactItem from '@/features/app/components/facts/FactItem.vue'
import FactList from '@/features/app/components/facts/FactList.vue'
import RecordRemoval from '@/features/app/components/record/RecordRemoval.vue'
import { useBackgroundPoll } from '@/features/app/composables/useBackgroundPoll'
import { useCloseAfter } from '@/features/app/composables/useCloseAfter'
import { useLoadFailure } from '@/features/app/composables/useLoadFailure'
import { interfacesPaths } from '../../paths'
import { captureDetails, type CaptureDetail } from '../models'
import { usePacketCaptureStore } from '../stores/packetCapture'
import { useCaptureText } from '../useCaptureText'
import CapturedPackets from './CapturedPackets.vue'
import EmptyListCard from '@/features/app/components/EmptyListCard.vue'

/**
 * A capture job, read-only: its settings, starting and stopping it, its files
 * to download, and the packets it captured, as tcpdump prints them at a level
 * of detail. Removing it deletes its files.
 */
const props = defineProps<{ id: string }>()

const { t } = useTranslation()
const closeAfter = useCloseAfter(interfacesPaths.packetCapture)
const store = usePacketCaptureStore()
const { control, download, removal, packets } = store
const text = useCaptureText()
const headingId = useId()

const job = computed(() => store.list.rows.find(({ id }) => id === props.id))
const name = computed(() => (job.value ? text.name(job.value) : ''))
const detail = ref<CaptureDetail>('normal')
const total = computed(() =>
  (packets.data ?? []).reduce((sum, group) => sum + group.packets.length, 0)
)

useLoadFailure(() => packets.error)
const load = () => packets.load(props.id, detail.value)
watch(
  () => props.id,
  () => packets.clear()
)
watch([() => props.id, detail], load, { immediate: true })
// New packets of a running capture show as they come; a stopped one's do not change.
// The load above may still run: each one has the firewall read the whole capture.
useBackgroundPoll(() => packets.loadQuietly(props.id, detail.value), 1000, {
  enabled: () => !!job.value?.running,
  whileHidden: true,
})
// A capture that ends has all its packets: show them.
watch(
  () => job.value?.running,
  (running, before) => {
    if (before && running === false) void load()
  }
)

function remove() {
  void closeAfter(() => removal.run(props.id, name.value))
}
</script>

<template>
  <RecordDrawer
    :title="t('interfaces.packet_capture.title_one')"
    :close-to="interfacesPaths.packetCapture"
    :record="job"
    :loaded="store.isLoaded"
    :failed="!!store.list.error"
    :denied="store.list.denied"
    :gone-text="t('interfaces.packet_capture.gone')"
  >
    <template #default="{ record: job }">
      <section class="border rounded pa-4 mb-3">
        <div class="d-flex flex-wrap align-center ga-2 mb-3">
          <h2 class="text-title-large font-weight-semibold text-break flex-grow-1">
            {{ name }}
          </h2>
          <v-status-chip :color="job.running ? 'success' : undefined">
            {{
              job.running
                ? t('interfaces.packet_capture.status.running')
                : t('interfaces.packet_capture.status.stopped')
            }}
          </v-status-chip>
        </div>
        <FactList>
          <FactItem
            :label="t('interfaces.packet_capture.columns.interfaces')"
            wide
          >
            <div
              v-for="label in text.interfaces(job)"
              :key="label"
            >
              {{ label }}
            </div>
          </FactItem>
          <FactItem :label="t('interfaces.packet_capture.columns.filter')">
            {{ text.filter(job) }}
          </FactItem>
          <FactItem :label="t('interfaces.packet_capture.fields.settings_promiscuous.label')">
            {{ job.promiscuous ? t('common.yes') : t('common.no') }}
          </FactItem>
          <FactItem
            :label="t('interfaces.packet_capture.fields.settings_snaplen.label')"
            :empty="!job.snaplen"
          >
            {{ job.snaplen }}
          </FactItem>
          <FactItem :label="t('interfaces.packet_capture.columns.count')">
            {{ job.count === '0' ? t('interfaces.packet_capture.unlimited') : job.count }}
          </FactItem>
        </FactList>
        <div class="d-flex flex-wrap ga-2 mt-3">
          <!-- Starting again overwrites the job's files: the tooltip says so. -->
          <v-tooltip
            :text="t('interfaces.packet_capture.restart_hint')"
            :disabled="job.running"
            location="bottom"
          >
            <template #activator="{ props: activator }">
              <v-btn
                v-bind="activator"
                variant="tonal"
                size="small"
                :color="job.running ? 'error' : 'success'"
                :prepend-icon="job.running ? mdiStop : mdiPlay"
                :loading="control.busy"
                @click="control.run(job.running ? 'stop' : 'start', job.id)"
              >
                {{
                  job.running
                    ? t('interfaces.packet_capture.stop')
                    : t('interfaces.packet_capture.restart')
                }}
              </v-btn>
            </template>
          </v-tooltip>
          <v-tooltip
            :text="t('interfaces.packet_capture.download_hint')"
            location="bottom"
          >
            <template #activator="{ props: activator }">
              <v-btn
                v-bind="activator"
                variant="tonal"
                size="small"
                :prepend-icon="mdiDownload"
                :loading="download.busy"
                @click="download.run(job.id)"
              >
                {{ t('interfaces.packet_capture.download') }}
              </v-btn>
            </template>
          </v-tooltip>
        </div>
        <ActionError
          :action="control"
          class="mt-3"
        />
        <ActionError
          :action="download"
          class="mt-3"
        />
      </section>

      <section
        class="border rounded pa-4"
        :aria-labelledby="headingId"
      >
        <div class="d-flex flex-wrap align-center ga-2 mb-3">
          <h2
            :id="headingId"
            class="text-title-medium flex-grow-1"
          >
            {{ t('interfaces.packet_capture.packets.title') }}
          </h2>
          <v-btn-toggle
            v-model="detail"
            mandatory
            divided
            variant="outlined"
            density="compact"
            :aria-label="t('interfaces.packet_capture.packets.detail')"
          >
            <v-btn
              v-for="level in captureDetails"
              :key="level"
              :value="level"
              :aria-pressed="detail === level"
              :text="t(`interfaces.packet_capture.packets.details.${level}`)"
              size="x-small"
            />
          </v-btn-toggle>
        </div>

        <!-- Always mounted, for its live region. -->
        <StateNotice :state="packets.loading && !packets.data ? 'loading' : undefined" />
        <DeniedNotice
          v-if="packets.denied"
          :error="packets.error"
        />
        <EmptyListCard v-else-if="packets.data && total === 0">
          {{
            job.running
              ? t('interfaces.packet_capture.packets.none_yet')
              : t('interfaces.packet_capture.packets.none')
          }}
        </EmptyListCard>
        <CapturedPackets
          v-else-if="packets.data"
          :groups="packets.data"
        />
      </section>

      <RecordRemoval
        :id="`capture-${job.id}-danger`"
        :action="removal"
        :title="t('interfaces.packet_capture.remove.title')"
        :message="t('interfaces.packet_capture.remove.message')"
        :label="t('interfaces.packet_capture.remove.label')"
        @confirm="remove"
      />
    </template>
  </RecordDrawer>
</template>
