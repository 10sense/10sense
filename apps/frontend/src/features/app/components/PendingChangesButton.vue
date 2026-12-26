<script setup lang="ts">
/**
 * Apply for the changes saved but not applied on the page on screen, next to
 * the page's title: a split button. With one source pending the main part
 * applies it; with several it says how many and opens the menu, which lists
 * each source with what is pending (each change saved since its last successful
 * apply), in the status colour, and its own Apply. A failed apply opens the menu,
 * with why; a success shows only on the button, for `RESULT_MS`, and not once the page is left. It stays
 * mounted with its page's frame, so what it shows carries over from tab to tab.
 */
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import { mdiCheck, mdiChevronDown } from '@mdi/js'
import { keepFocus } from '@/features/app/composables/keepFocus'
import { useReconfigure, type Phase, type SourceView } from '@/features/app/reconfigure/context'
import { useMessage } from '@/lib/useMessage'
import type { SourceId } from '@/features/app/stores/reconfigureStore'

/** How long a success stays on show. */
const RESULT_MS = 5000

const { render } = useMessage()
const reconfigure = useReconfigure()
const sources = reconfigure.page

/** The most urgent of the sources: what the button looks like. */
const phase = computed<Phase>(() => {
  const phases = sources.value.map((source) => source.phase)
  return (
    (['applying', 'error', 'pending', 'success'] as const).find((p) => phases.includes(p)) ?? 'idle'
  )
})
const color = computed(() =>
  phase.value === 'success' || phase.value === 'error' ? phase.value : 'warning'
)
const several = computed(() => sources.value.length > 1)
const only = computed<SourceView | null>(() => (several.value ? null : (sources.value[0] ?? null)))
/** What the main part applies, with one source. */
const toApply = computed(() => only.value?.id ?? null)

/** What a source lists: the failure, else what is pending, oldest first. */
function listed(source: SourceView) {
  return source.changes.map((notice) => render(notice.message))
}
const failure = (source: SourceView) => render(source.error)
/**
 * How applying went, for screen readers: the menu is there only while open. What
 * was saved is not said here, its toast already announces it.
 */
const announcement = computed(() => {
  for (const source of sources.value) {
    const text = failure(source) || render(source.result)
    if (text) return text
  }
  return ''
})
/** What the main part counts: the changes of the one source, else the sources. */
const count = computed(() => only.value?.changes.length ?? 0)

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

/** A success is on show for `RESULT_MS`, and not once its page is left. */
const timers = new Map<SourceId, ReturnType<typeof setTimeout>>()
const successes = computed(
  () =>
    new Map(
      sources.value.filter((s) => s.phase === 'success').map((s) => [s.id, s.result] as const)
    )
)
watch(
  successes,
  (now, before = new Map()) => {
    for (const [id, result] of now) {
      // Each apply has a result of its own: the next one starts the time again.
      if (before.get(id) === result) continue
      clearTimeout(timers.get(id))
      timers.set(
        id,
        setTimeout(() => {
          timers.delete(id)
          reconfigure.dismiss(id)
        }, RESULT_MS)
      )
    }
    for (const id of before.keys()) {
      if (now.has(id)) continue
      clearTimeout(timers.get(id))
      timers.delete(id)
      reconfigure.dismiss(id)
    }
  },
  { immediate: true }
)
onBeforeUnmount(() => {
  // The ids with a timer are the successes on show.
  for (const [id, timer] of timers) {
    clearTimeout(timer)
    reconfigure.dismiss(id)
  }
  timers.clear()
})

/** The menu; a failed apply opens it, with why. */
const menu = ref(false)
watch(phase, (now) => {
  if (now === 'error') menu.value = true
  // Nothing left to list: don't leave the empty menu open.
  else if (now === 'success' || now === 'idle') menu.value = false
})

function apply(id: SourceId) {
  // The button is disabled while applying: then the page's heading.
  void keepFocus(
    () => reconfigure.apply(id),
    () => document.querySelector<HTMLElement>('h1[tabindex]')
  )
}
function onMain() {
  if (toApply.value) apply(toApply.value)
  else menu.value = !menu.value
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
          @click="onMain"
        >
          <template v-if="phase === 'success'">
            <v-icon
              :icon="mdiCheck"
              aria-hidden="true"
            />
            <span class="ms-1">{{ $t('app.pending.done') }}</span>
          </template>
          <template v-else-if="several">
            {{ $t('app.pending.several', { count: sources.length }) }}
          </template>
          <template v-else>
            {{ $t('app.pending.apply') }}
            <v-badge
              v-if="count > 0"
              :content="count"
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
            <v-list
              v-if="phase !== 'success'"
              density="compact"
              bg-color="transparent"
              class="pa-0"
            >
              <template
                v-for="source in sources"
                :key="source.id"
              >
                <v-list-subheader>{{ $t(source.labelKey) }}</v-list-subheader>
                <div
                  v-if="failure(source)"
                  class="text-body-medium mb-1 px-4"
                >
                  {{ failure(source) }}
                </div>
                <v-list-item
                  v-for="change in listed(source)"
                  :key="`${source.id}:${change}`"
                  :title="change"
                />
                <div
                  v-if="several"
                  class="px-4 py-1"
                >
                  <v-btn
                    :color="color"
                    variant="flat"
                    size="small"
                    :loading="source.phase === 'applying'"
                    :disabled="source.phase === 'applying'"
                    @click="apply(source.id)"
                  >
                    {{ $t('app.pending.apply') }}
                  </v-btn>
                </div>
              </template>
            </v-list>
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
/* CSS kept: Vuetify's tint (variant="tonal") colours the text too, and has no
   fade. A tint of the status colour, over the surface so the page does not
   show through. */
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
