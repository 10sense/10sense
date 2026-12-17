<script setup lang="ts">
import { computed, nextTick, useTemplateRef, watch } from 'vue'
import { storeToRefs } from 'pinia'
import { useIntervalFn, useNow } from '@vueuse/core'
import { mdiLanDisconnect, mdiRefresh } from '@mdi/js'
import { useConnectionStore } from '../stores/connectionStore'

/**
 * Covers the page while the firewall's API does not answer (see lib/apiRetry):
 * why, when the next check runs, and a button to check now. What the page
 * loads waits meanwhile and arrives once the firewall answers, so the page
 * under it needs no error of its own. The app shell makes that page inert;
 * the top bar and the navigation stay usable.
 *
 * Contained in the shell's content, which the document scrolls: the card
 * sticks to the top of the window, below the top bar.
 */
const connection = useConnectionStore()
const { outage } = storeToRefs(connection)
const open = computed(() => outage.value !== null)

const now = useNow({ scheduler: (tick) => useIntervalFn(tick, 1000) })
/** Whole seconds to the next check, or null while one runs. */
const seconds = computed(() => {
  const nextAt = outage.value?.nextAt
  if (nextAt == null) return null
  return Math.max(0, Math.ceil((nextAt - now.value.getTime()) / 1000))
})
const checking = computed(() => !seconds.value)

const causes = {
  offline: 'app.connection.cause.offline',
  unreachable: 'app.connection.cause.unreachable',
  timeout: 'app.connection.cause.timeout',
  gateway: 'app.connection.cause.gateway',
} as const
const causeKey = computed(() => (outage.value ? causes[outage.value.cause] : causes.unreachable))

// The page under the overlay turns inert, which takes the focus out of it:
// it goes to "Retry now", and back once the page is usable again.
const retryButton = useTemplateRef<{ $el: HTMLElement }>('retryButton')
let returnTo: HTMLElement | null = null
watch(
  open,
  (isOpen) => {
    if (!isOpen) return
    const active = document.activeElement
    returnTo = active instanceof HTMLElement && active.closest('#main-content') ? active : null
  },
  { flush: 'pre' }
)
async function onShown() {
  await nextTick()
  const active = document.activeElement
  if (returnTo || !active || active === document.body) retryButton.value?.$el.focus()
}
function onHidden() {
  if (returnTo?.isConnected) returnTo.focus({ preventScroll: true })
  returnTo = null
}
</script>

<template>
  <v-overlay
    :model-value="open"
    contained
    persistent
    no-click-animation
    :close-on-back="false"
    class="align-start justify-center"
    content-class="position-sticky top-0 pt-16 px-4"
    @after-enter="onShown"
    @after-leave="onHidden"
  >
    <v-card
      v-if="outage"
      max-width="420"
    >
      <div role="alert">
        <v-card-item>
          <template #prepend>
            <v-icon
              :icon="mdiLanDisconnect"
              color="error"
            />
          </template>
          <v-card-title
            tag="h2"
            class="text-wrap"
            >{{ $t('app.connection.title') }}</v-card-title
          >
        </v-card-item>
        <v-card-text class="pb-0">
          <p>{{ $t(causeKey) }}</p>
          <p class="mt-2">{{ $t('app.connection.waiting') }}</p>
        </v-card-text>
      </div>
      <v-card-text class="text-medium-emphasis">
        <template v-if="checking">{{ $t('app.connection.checking') }}</template>
        <template v-else>{{ $t('app.connection.next_check', { seconds }) }}</template>
      </v-card-text>
      <v-card-actions>
        <v-spacer />
        <v-btn
          ref="retryButton"
          color="primary"
          variant="flat"
          :prepend-icon="mdiRefresh"
          :loading="checking"
          @click="connection.retryNow()"
        >
          {{ $t('app.connection.retry_now') }}
        </v-btn>
      </v-card-actions>
    </v-card>
  </v-overlay>
</template>
