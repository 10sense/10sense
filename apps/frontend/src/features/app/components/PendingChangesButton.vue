<script setup lang="ts">
/**
 * Apply for the changes saved but not applied, next to the page's title: a
 * split button. Its menu lists what is pending (each change saved since the
 * last successful apply), in the status colour; a failed apply opens it, with
 * why, for `RESULT_MS`. A success shows only on the button. The state is shared (see `pendingChanges`), so it carries over
 * from tab to tab.
 */
import { computed, ref, watch } from 'vue'
import { mdiCheck, mdiChevronDown } from '@mdi/js'
import { keepFocus } from '@/features/app/composables/keepFocus'
import {
  pendingChanges,
  pendingNotices,
  pendingOutcome,
} from '@/features/app/composables/pendingChanges'
import { useMessage } from '@/lib/useMessage'

const { render } = useMessage()

const phase = computed(() => pendingChanges.phase)
const color = computed(() =>
  phase.value === 'success' || phase.value === 'error' ? phase.value : 'warning'
)
/** The failure, or how the apply went: in place of the list after a success. */
const outcome = computed(() => {
  const text = render(pendingOutcome())
  if (text) return text
  return phase.value === 'success' ? render({ key: 'app.pending.applied' }) : ''
})
/** What is pending, oldest first. */
const changes = computed(() => pendingNotices().map((notice) => render(notice.message)))
/** The menu is there only while open: the latest of what it says, for screen readers. */
const announcement = computed(() => outcome.value || changes.value.at(-1) || '')

const root = ref<HTMLElement | null>(null)
// Going while it has the focus: the focus goes to the page's heading.
watch(
  phase,
  (now) => {
    if (now === 'idle' && root.value?.contains(document.activeElement)) {
      document.querySelector<HTMLElement>('h1[tabindex]')?.focus({ preventScroll: true })
    }
  },
  { flush: 'pre' }
)

/** The menu; a failed apply opens it, with why, until it goes. */
const menu = ref(phase.value === 'error')
watch(phase, (now) => {
  menu.value = now === 'error'
})

function onApply() {
  const slice = pendingChanges.active
  if (!slice) return
  // The button is disabled while applying: then the page's heading.
  void keepFocus(
    () => slice.apply(),
    () => document.querySelector<HTMLElement>('h1[tabindex]')
  )
}
</script>

<template>
  <v-expand-x-transition appear>
    <div
      v-if="phase !== 'idle'"
      ref="root"
      class="d-flex align-center"
    >
      <!-- Two buttons of the size of the service controls, joined: a v-btn-group
         sizes them by its own density instead. -->
      <div
        class="d-flex"
        role="group"
        :aria-label="$t('app.pending.title')"
      >
        <v-btn
          :color="color"
          variant="flat"
          size="small"
          class="pending-btn rounded-e-0"
          :loading="phase === 'applying'"
          :disabled="phase === 'applying'"
          :readonly="phase === 'success'"
          :aria-disabled="phase === 'success' ? 'true' : undefined"
          @click="onApply"
        >
          <template v-if="phase === 'success'">
            <v-icon
              :icon="mdiCheck"
              aria-hidden="true"
            />
            <span class="ms-1">{{ $t('app.pending.done') }}</span>
          </template>
          <template v-else>
            {{ $t('app.pending.apply') }}
            <v-badge
              v-if="changes.length > 0"
              :content="changes.length"
              color="surface"
              inline
            />
          </template>
        </v-btn>
        <v-menu
          v-model="menu"
          location="bottom end"
          :close-on-content-click="false"
        >
          <template #activator="{ props: activator }">
            <v-btn
              v-bind="activator"
              :disabled="phase === 'success'"
              :color="color"
              variant="flat"
              size="small"
              class="pending-btn rounded-s-0 border-s"
              :aria-label="$t('app.pending.title')"
            >
              <v-icon
                :icon="mdiChevronDown"
                aria-hidden="true"
              />
            </v-btn>
          </template>
          <div
            class="pending-menu border border-opacity-100 rounded pa-3"
            :class="[color, `border-${color}`]"
          >
            <template v-if="phase !== 'success'">
              <div
                v-if="outcome"
                class="text-body-medium mb-1"
              >
                {{ outcome }}
              </div>
              <v-list
                v-if="changes.length > 0"
                density="compact"
                bg-color="transparent"
                class="pa-0"
              >
                <v-list-subheader>{{ $t('app.pending.title') }}</v-list-subheader>
                <v-list-item
                  v-for="change in changes"
                  :key="change"
                  :title="change"
                  class=""
                />
              </v-list>
            </template>
          </div>
        </v-menu>
      </div>
      <span
        role="status"
        class="d-sr-only"
        >{{ announcement }}</span
      >
    </div>
  </v-expand-x-transition>
</template>

<style scoped>
/* A tint of the status colour, over the surface so the page does not show through. */
.pending-menu {
  --tint: var(--v-theme-warning);
  transition: background-color 1s;

  background:
    linear-gradient(rgba(var(--tint), 0.2), rgba(var(--tint), 0.2)), rgb(var(--v-theme-surface));
}
/* The buttons change colour with the phase: fade it over a second. */
.pending-btn {
  transition: background-color 1s;
}
.success {
  --tint: var(--v-theme-success);
}
.error {
  --tint: var(--v-theme-error);
}
</style>
