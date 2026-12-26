<script setup lang="ts">
import {
  nextTick,
  onBeforeUnmount,
  onUnmounted,
  useTemplateRef,
  watch,
  type ComponentPublicInstance,
} from 'vue'
import { unrefElement, useMutationObserver, useResizeObserver } from '@vueuse/core'
import { useDefaults } from 'vuetify'
import { mdiClose } from '@mdi/js'

/**
 * What can be done with a list's chosen rows: a bar at the bottom of the page
 * while there are any, with their number and the actions (the slot: buttons
 * with an icon over the label). A `v-footer` of the app's layout, not a
 * `v-bottom-sheet`: that is a modal dialog, and the list stays in use. The
 * buttons' look is the `BulkSelectionActions` defaults.
 */
const props = defineProps<{ selectedCount: number }>()
const emit = defineEmits<{ clear: [] }>()
defineSlots<{ default(): unknown }>()

useDefaults()

const bar = useTemplateRef<ComponentPublicInstance>('bar')

/**
 * The bar's button that has the keyboard focus. An action takes the focus away
 * when it disables its button, or ends the selection and so removes the bar.
 */
let focused: HTMLElement | null = null
const isDisabled = (el: HTMLElement) => el.matches(':disabled')

function onFocusin({ target }: FocusEvent) {
  if (target !== unrefElement(bar)) focused = target as HTMLElement
}
/** The user moved on, unless the focus only went between the bar and its disabled button. */
function onFocusout({ target, relatedTarget }: FocusEvent) {
  const el = unrefElement(bar)
  if (target === el ? relatedTarget === focused : relatedTarget === el) return
  if (target === el || (focused && !isDisabled(focused))) focused = null
}

// While its button is disabled the bar itself has the focus, then the button again.
useMutationObserver(
  () => unrefElement(bar),
  () => {
    if (!focused?.isConnected) return
    const target = isDisabled(focused) ? unrefElement(bar) : focused
    if (document.activeElement !== target) target?.focus({ preventScroll: true })
  },
  { subtree: true, attributeFilter: ['disabled'] }
)

const holdsFocus = () => unrefElement(bar)?.contains(document.activeElement) === true
const focusMain = () => document.querySelector<HTMLElement>('main')?.focus({ preventScroll: true })

// Once the bar is gone, to the page's content. Asked before it goes.
watch(
  () => props.selectedCount > 0,
  async (shown) => {
    const hadFocus = holdsFocus()
    focused = null
    if (shown || !hadFocus) return
    await nextTick()
    focusMain()
  }
)

// The bar goes with its list when an action removes the last row (`TableContainer`).
let hadFocus = false
onBeforeUnmount(() => {
  hadFocus = holdsFocus()
})
onUnmounted(() => {
  if (hadFocus && document.activeElement === document.body) focusMain()
})

/** Scrolls the row that has the focus (or what has it, outside a table) clear of the bar. */
function reveal() {
  const el = unrefElement(bar)
  const active = document.activeElement
  if (!el || !active?.closest('main') || el.contains(active)) return
  const target = active.closest('tr') ?? active
  // The page itself (`main`) has nothing to reveal.
  if (target.matches('main')) return
  if (target.getBoundingClientRect().bottom > el.getBoundingClientRect().top)
    target.scrollIntoView({ block: 'nearest' })
}

// The bar appears, or wraps, over what was just chosen. In the next frame the layout
// knows its height; then `v-main` grows by it, in a transition: only after that is there
// room to scroll the last rows.
useResizeObserver(
  () => unrefElement(bar),
  () =>
    requestAnimationFrame(async () => {
      const main = document.querySelector('main')
      await Promise.allSettled(main?.getAnimations().map(({ finished }) => finished) ?? [])
      reveal()
    })
)
</script>

<template>
  <!-- Always there: a screen reader only announces changes of a region it knows. -->
  <span
    class="d-sr-only"
    role="status"
    >{{
      selectedCount > 0 ? $t('app.bulk_selection.selected', { count: selectedCount }) : ''
    }}</span
  >
  <v-footer
    v-if="selectedCount > 0"
    ref="bar"
    app
    tabindex="-1"
    tag="section"
    border="t"
    class="flex-wrap ga-4 pa-4 pa-md-8"
    :aria-label="$t('app.bulk_selection.label')"
    @focusin="onFocusin"
    @focusout="onFocusout"
  >
    <div class="d-flex align-center ga-2">
      <span class="text-title-medium">{{
        $t('app.bulk_selection.selected', { count: selectedCount })
      }}</span>
      <v-btn
        :icon="mdiClose"
        :stacked="false"
        size="small"
        :aria-label="$t('app.bulk_selection.clear')"
        :title="$t('app.bulk_selection.clear')"
        @click="emit('clear')"
      />
    </div>
    <div class="d-flex flex-wrap ga-2 ms-auto">
      <slot />
    </div>
  </v-footer>
</template>
