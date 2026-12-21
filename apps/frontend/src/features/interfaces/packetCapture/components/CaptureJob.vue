<script setup lang="ts">
import { computed, ref, useId, watch } from 'vue'
import { useRouter } from 'vue-router'
import { useTranslation } from 'i18next-vue'
import { mdiDownload, mdiPlay, mdiRefresh, mdiStop } from '@mdi/js'
import ActionError from '@/features/app/components/ActionError.vue'
import DetailDrawer from '@/features/app/components/DetailDrawer.vue'
import DrawerFooter from '@/features/app/components/DrawerFooter.vue'
import StateNotice from '@/features/app/components/StateNotice.vue'
import FactItem from '@/features/app/components/facts/FactItem.vue'
import FactList from '@/features/app/components/facts/FactList.vue'
import RecordRemoval from '@/features/app/components/record/RecordRemoval.vue'
import { useMessage } from '@/lib/useMessage'
import { interfacesPaths } from '../../paths'
import { captureDetails, type CaptureDetail } from '../models'
import { usePacketCaptureStore } from '../stores/packetCapture'
import { useCaptureText } from '../useCaptureText'

/**
 * A capture job, read-only: its settings, starting and stopping it, its files
 * to download, and the packets it captured, as tcpdump prints them at a level
 * of detail. Removing it deletes its files.
 */
const props = defineProps<{ id: string }>()

const { t } = useTranslation()
const { render } = useMessage()
const router = useRouter()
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

const load = () => packets.load(props.id, detail.value)
watch(
  () => props.id,
  () => {
    packets.clear()
    control.clear()
    download.clear()
  }
)
watch([() => props.id, detail], load, { immediate: true })
// A capture that ends has all its packets: show them.
watch(
  () => job.value?.running,
  (running, before) => {
    if (before && running === false) void load()
  }
)

/** tcpdump's time, `2026-12-21T14:00:00.123456`, without the `T`. */
const time = (timestamp: string) => timestamp.replace('T', ' ')

async function remove() {
  if (await removal.run(props.id, name.value)) await router.push(interfacesPaths.packetCapture)
}
</script>

<template>
  <DetailDrawer
    :loading="!job && !store.isLoaded && !store.list.error"
    :title="t('interfaces.packet_capture.title_one')"
    :close-to="interfacesPaths.packetCapture"
  >
    <template v-if="job">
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
          <FactItem
            :label="t('interfaces.packet_capture.columns.filter')"
            wide
          >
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
          <v-btn
            variant="outlined"
            size="small"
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
          <v-btn
            variant="outlined"
            size="small"
            :prepend-icon="mdiDownload"
            :loading="download.busy"
            @click="download.run(job.id)"
          >
            {{ t('interfaces.packet_capture.download') }}
          </v-btn>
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
          <v-btn
            :icon="mdiRefresh"
            variant="text"
            size="small"
            :loading="packets.loading"
            :aria-label="t('interfaces.packet_capture.packets.refresh')"
            :title="t('interfaces.packet_capture.packets.refresh')"
            @click="load"
          />
        </div>

        <StateNotice
          v-if="packets.error"
          state="error"
          :message="render(packets.error)"
          @retry="load"
        />
        <StateNotice v-else-if="!packets.data" />
        <StateNotice
          v-else-if="total === 0"
          state="empty"
          :message="
            job.running
              ? t('interfaces.packet_capture.packets.none_yet')
              : t('interfaces.packet_capture.packets.none')
          "
        />
        <template v-else>
          <section
            v-for="group in packets.data"
            :key="group.device"
            class="mb-3"
          >
            <h3 class="text-title-small mb-1">
              {{
                group.name
                  ? t('interfaces.packet_capture.packets.interface', {
                      name: group.name,
                      device: group.device,
                    })
                  : group.device
              }}
              <span class="text-medium-emphasis font-weight-regular">
                ·
                {{ t('interfaces.packet_capture.packets.count', { count: group.packets.length }) }}
              </span>
            </h3>
            <div
              v-for="(packet, index) in group.packets"
              :key="index"
              class="border-b py-2"
            >
              <div class="d-flex flex-wrap ga-2 text-body-small text-medium-emphasis">
                <span>{{ time(packet.timestamp) }}</span>
                <span v-if="packet.src || packet.dst">{{
                  t('interfaces.packet_capture.packets.route', { src: packet.src, dst: packet.dst })
                }}</span>
              </div>
              <pre class="text-body-small text-pre-wrap text-break mb-0">{{ packet.raw }}</pre>
            </div>
          </section>
        </template>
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
    <StateNotice
      v-else-if="store.isLoaded"
      state="empty"
      :message="t('interfaces.packet_capture.gone')"
    />
    <template #footer="{ close }"><DrawerFooter @close="close" /></template>
  </DetailDrawer>
</template>
