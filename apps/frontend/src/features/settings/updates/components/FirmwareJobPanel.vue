<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, useId, watch } from 'vue'
import type { ParseKeys } from 'i18next'
import type { Message } from '@shared/i18n/message'
import { copyText } from '@/lib/clipboard'
import { useMessage } from '@/lib/useMessage'
import { useExpectedDowntime } from '@/features/app/composables/useExpectedDowntime'
import { useFirmwareJobStore, type FirmwareJobState } from '../stores/job'
import OutputBlock from '../../components/OutputBlock.vue'
import { mdiContentCopy } from '@mdi/js'

/**
 * The firmware job: what it does, how it goes, and its output. Every Updates
 * tab that starts jobs or is blocked by them renders it, always (no `v-if`):
 * it shows nothing without a job, but it keeps the job up to date, and its live
 * regions must exist before their text changes.
 */
const props = defineProps<{
  /**
   * Shows no title, no note on the output and nothing of a job that starts, runs or has ended, where the page
   * around the panel says enough. The first and last are still there for screen
   * readers.
   */
  compact?: boolean
  /** Shows nothing, as without a job: the page has no more use for this one. */
  dismissed?: boolean
}>()
// A compact panel has no card, and its output takes the height it is given.
const job = useFirmwareJobStore()
const { render } = useMessage()
const titleId = useId()

const statusKeys: Record<FirmwareJobState, ParseKeys | null> = {
  idle: null,
  starting: 'settings.updates.job.status.starting',
  running: 'settings.updates.job.status.running',
  rebooting: 'settings.updates.job.status.rebooting',
  done: 'settings.updates.job.status.done',
  rebooted: 'settings.updates.job.status.rebooted',
  // `job.error` says it.
  failed: null,
}
// A firewall that does not answer for a while is not said: polling goes on, and
// the output stops until it answers. It said little but alarmed.
const statusKey = computed<ParseKeys | null>(() => statusKeys[job.status])
/**
 * A compact panel says nothing of a job that starts, runs or has ended, nor of
 * the reboot: the page does, the reboot in a modal.
 */
const quiet = computed(
  () => props.compact && ['starting', 'running', 'rebooting', 'done'].includes(job.status)
)
// An update restarts the web GUI, and may reboot: not the app's connection-lost
// dialog's to tell, unless the firewall stays away while the job runs.
useExpectedDowntime(() => job.busy && !job.reconnecting)
const visible = computed(() => !props.dismissed && (statusKey.value !== null || job.error !== null))
const layout = computed(() =>
  props.compact ? 'd-flex flex-column mb-3' : 'border rounded pa-4 mb-3'
)

let unfollow: (() => void) | undefined
onMounted(() => {
  // Each view opens with a clean console: a job that has ended is not its own.
  job.dismiss()
  unfollow = job.follow()
})
onBeforeUnmount(() => unfollow?.())

const copyResult = ref<Message | null>(null)
async function copy() {
  // Emptied first, so that the same result is announced again.
  copyResult.value = null
  copyResult.value = (await copyText(job.log)).message
}
// It is about output that has moved on.
watch(
  () => job.status,
  () => (copyResult.value = null)
)
</script>

<template>
  <section
    :class="visible ? layout : 'd-sr-only'"
    :aria-labelledby="job.title ? titleId : undefined"
  >
    <h2
      v-if="job.title"
      :id="titleId"
      class="text-body-large font-weight-semibold mb-2"
      :class="{ 'd-sr-only': compact }"
    >
      {{ render(job.title) }}
    </h2>
    <div role="alert">
      <v-alert
        v-if="job.error"
        color="error"
        role="none"
        class="py-2 mb-2"
      >
        {{ render(job.error) }}
      </v-alert>
    </div>
    <div
      class="d-flex align-center ga-2"
      :class="{ 'mb-2': statusKey && !quiet }"
    >
      <v-spinner
        v-if="job.busy && !quiet"
        aria-hidden="true"
      />
      <p
        class="mb-0"
        :class="{ 'd-sr-only': quiet }"
        role="status"
      >
        {{ statusKey ? $t(statusKey) : '' }}
      </p>
    </div>
    <template v-if="job.log">
      <div
        class="position-relative"
        :class="{ 'fill-output': compact }"
      >
        <OutputBlock
          :label="$t('settings.updates.job.output')"
          :text="job.log"
          follow
        />
        <!-- Inside the block: over its bottom margin, if any, clear of its scrollbar. -->
        <v-btn
          size="small"
          variant="outlined"
          class="position-absolute bottom-0 right-0 me-4 bg-surface"
          :class="compact ? 'mb-2' : 'mb-4'"
          :aria-label="$t('settings.updates.job.copy')"
          :title="$t('settings.updates.job.copy')"
          @click="copy"
        >
          <v-icon
            :icon="mdiContentCopy"
            aria-hidden="true"
          />
        </v-btn>
      </div>
      <p
        v-if="!compact"
        class="text-body-small text-medium-emphasis mb-2"
      >
        {{ $t('settings.updates.job.note') }}
      </p>
      <span
        class="text-body-small"
        role="status"
        data-testid="copy-result"
        >{{ render(copyResult) }}</span
      >
    </template>
  </section>
</template>

<style scoped>
/* CSS kept: Vuetify has no way to size a child to what is left of a column.
   The output adds no height of its own: it fills what is left of the column. */
.fill-output {
  flex: 1 1 0;
  min-height: 16rem;
}
.fill-output :deep(.output-block) {
  position: absolute;
  inset: 0;
  max-height: none;
  margin: 0 !important;
}
</style>
