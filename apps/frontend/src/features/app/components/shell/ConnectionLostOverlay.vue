<script setup lang="ts">
import { computed, shallowRef, useTemplateRef, watch } from 'vue'
import { storeToRefs } from 'pinia'
import { useTimeoutFn } from '@vueuse/core'
import { mdiLanConnect, mdiLanDisconnect } from '@mdi/js'
import { instancesPath } from '@/features/multiadmin/paths'
import type { OutageCause } from '@/lib/bus'
import { multiMode } from '@/lib/mode'
import { reloadTo } from '@/lib/reload'
import { useInstanceStore } from '@/store/instanceStore'
import { useConnectionStore } from '../../stores/connectionStore'

/**
 * Covers the whole app while the firewall's API does not answer (see
 * lib/apiRetry): why, and a spinner that lights up while a check runs.
 * What the page loads waits meanwhile and arrives once the firewall answers,
 * so the page under it needs no error of its own. Once it answers, the dialog
 * says so for a few seconds, then goes.
 *
 * A modal dialog: it keeps the focus and sits above every other overlay,
 * drawer and dialog of the app (theirs start at 2400), so nothing under it
 * can be used until the firewall answers. Multi-admin has a way out: the
 * firewall that does not answer is one of several.
 */
const { outage } = storeToRefs(useConnectionStore())

/** How long "Reconnected" shows before the dialog goes. */
const RESTORED_MS = 3000
/** "Reconnected" is the state shown, until the dialog has gone. */
const restored = shallowRef(false)
/** The dialog stays for "Reconnected". */
const lingering = shallowRef(false)
const linger = useTimeoutFn(() => (lingering.value = false), RESTORED_MS, { immediate: false })
watch(
  () => outage.value !== null,
  (down, wasDown) => {
    if (down) {
      linger.stop()
      lingering.value = false
      restored.value = false
    } else if (wasDown) {
      restored.value = true
      lingering.value = true
      linger.start()
    }
  }
)
const open = computed(() => outage.value !== null || lingering.value)

/** A check runs: no next one is planned yet. */
const running = computed(() => outage.value !== null && outage.value.nextAt === null)
/** A check shows for at least a second, so a quick one does not just flicker. */
const held = shallowRef(false)
const hold = useTimeoutFn(() => (held.value = false), 1000, { immediate: false })
watch(
  running,
  (isRunning) => {
    if (!isRunning) return
    held.value = true
    hold.start()
  },
  { immediate: true }
)
const checking = computed(() => running.value || held.value)

const causes = {
  offline: 'app.connection.cause.offline',
  unreachable: 'app.connection.cause.unreachable',
  timeout: 'app.connection.cause.timeout',
  gateway: 'app.connection.cause.gateway',
} as const satisfies Record<OutageCause, string>
const causeKey = computed(() => causes[outage.value?.cause ?? 'unreachable'])

/**
 * Multi-admin: to the list of firewalls, with none selected, so that nothing
 * asks the one that does not answer. A new page, as when switching firewalls:
 * what waits for this one is dropped. Only when the firewall is what does not
 * answer: without a network, or without the multi-admin backend, that page
 * would not load either.
 */
const canChooseOther = computed(
  () => multiMode && (outage.value?.cause === 'gateway' || outage.value?.cause === 'timeout')
)
function chooseOther() {
  useInstanceStore().clear()
  reloadTo(instancesPath)
}

/** "Reconnected" takes the height of the card it replaces, so the dialog keeps its size. */
const lostCard = useTemplateRef<{ $el: HTMLElement }>('lostCard')
const lostHeight = shallowRef<number>()
watch(
  restored,
  (isRestored) => {
    if (isRestored) lostHeight.value = lostCard.value?.$el.offsetHeight
  },
  { flush: 'pre' }
)

// The dialog takes the focus; it goes back to where it was once the app is
// usable again.
let returnTo: HTMLElement | null = null
watch(
  open,
  (isOpen) => {
    if (!isOpen) return
    const active = document.activeElement
    returnTo = active instanceof HTMLElement && active !== document.body ? active : null
  },
  { flush: 'pre' }
)
function onHidden() {
  // Back to the first state only once out of sight, so it does not flash by.
  if (!open.value) restored.value = false
  if (returnTo?.isConnected) returnTo.focus({ preventScroll: true })
  returnTo = null
}
</script>

<template>
  <v-dialog
    :model-value="open"
    persistent
    no-click-animation
    :close-on-back="false"
    :z-index="3000"
    max-width="420"
    elevation="3"
    opacity="var(--v-scrim-opacity)"
    class="connection-dialog"
    @after-leave="onHidden"
  >
    <v-card
      v-if="!restored"
      ref="lostCard"
      border="thin error opacity-100"
      class="connection-card--error"
    >
      <div role="alert">
        <v-card-item class="text-center pt-6">
          <v-icon
            :icon="mdiLanDisconnect"
            color="error"
            size="48"
          />
          <v-card-title
            tag="h2"
            class="text-wrap mt-5"
            >{{ $t('app.connection.title') }}</v-card-title
          >
        </v-card-item>
        <v-card-text>
          <p>{{ $t(causeKey) }}</p>
          <p class="mt-2">{{ $t('app.connection.waiting') }}</p>
        </v-card-text>
      </div>
      <!-- Turns from grey to the primary colour while a check runs. -->
      <v-card-text class="d-flex justify-center pb-6 pt-0">
        <v-progress-linear
          indeterminate
          :color="checking ? 'primary' : undefined"
          :class="{ 'text-disabled': !checking }"
          :aria-label="$t('app.connection.checking')"
          :aria-hidden="!checking || undefined"
        />
      </v-card-text>
      <v-card-actions
        v-if="canChooseOther"
        class="justify-end px-4 pb-4"
      >
        <v-btn
          variant="text"
          @click="chooseOther"
        >
          {{ $t('app.connection.choose_other') }}
        </v-btn>
      </v-card-actions>
    </v-card>
    <v-card
      v-else
      :height="lostHeight"
      border="thin success opacity-100"
      class="connection-card--success d-flex flex-column justify-center"
    >
      <v-card-item
        role="alert"
        class="text-center"
      >
        <v-icon
          :icon="mdiLanConnect"
          color="success"
          size="48"
        />
        <v-card-title
          tag="h2"
          class="text-wrap mt-5"
          >{{ $t('app.connection.restored.title') }}</v-card-title
        >
      </v-card-item>
    </v-card>
  </v-dialog>
</template>

<style scoped>
/* CSS kept: Vuetify's tint (variant="tonal") colours the text too. A tint of
   the state's colour over the card's own surface. */
.connection-card--error {
  background: color-mix(in srgb, rgb(var(--v-theme-error)) 12%, rgb(var(--v-theme-surface)));
}
.connection-card--success {
  background: color-mix(in srgb, rgb(var(--v-theme-success)) 12%, rgb(var(--v-theme-surface)));
}
</style>
