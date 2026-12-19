<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, onUnmounted, ref, useId } from 'vue'
import { useRouter } from 'vue-router'
import { useEventListener } from '@vueuse/core'
import { useDefaults, useDisplay } from 'vuetify'
import { mdiClose } from '@mdi/js'
import { useFormContext } from '../composables/useFormChecks'
import PlaceholderCard from './PlaceholderCard.vue'

/**
 * Tier D frame: a modal drawer on the right, over the list. Its look and the
 * focus trap are the `DetailDrawer` defaults.
 *
 * The route owns the open state: the drawer opens when a create/edit route
 * mounts it, and closing it navigates to `closeTo`. The close button, Cancel
 * and Escape discard unsaved edits without asking; a click beside the drawer
 * closes it only while there are none (`useFormChecks().dirty`, from the form
 * in it). Presentational only; the feature view supplies the fields and the
 * footer buttons.
 *
 * However the drawer closes, the focus goes back to what opened it, or to the
 * page's heading.
 */
const props = defineProps<{
  title: string
  /** Route to go back to when the drawer closes (the list). */
  closeTo: string
  /** What it shows is not there yet: a placeholder card instead of its content. */
  loading?: boolean
}>()

useDefaults()

// The whole window up to sm; from md a fixed width, as side panels for a form have
// (Fluent 592, Atlassian 600, Carbon 640). In pixels: the drawer's width is a number
// (its slide and the layout use it).
const WIDTH = 600
const display = useDisplay()
const width = computed(() => (display.smAndDown.value ? display.width.value : WIDTH))

const router = useRouter()
const id = useId()
const open = ref(false)
/** Unsaved edits: a click on the scrim does nothing. Drawers without a form have none. */
const form = useFormContext()

/** What opened the drawer; the body when that was its URL. */
let trigger: Element | null = null
let hadFocus = false

const element = () => document.getElementById(id)
const isInDrawer = (el: Element) => element()?.contains(el) ?? false

onMounted(async () => {
  trigger = document.activeElement
  open.value = true
  // A modal dialog takes the focus: its title, from which Tab goes on into it.
  await nextTick()
  document.getElementById(`${id}-title`)?.focus()
})

// The focus may already be on the body, when the element that had it was
// disabled or hidden.
onBeforeUnmount(() => {
  const focused = document.activeElement
  hadFocus = !focused || focused === document.body || isInDrawer(focused)
})

// Everything the navigation changes on the page has been changed by now.
onUnmounted(() => {
  if (hadFocus) restoreFocus()
})

function restoreFocus() {
  const main = document.querySelector('main')
  for (const target of [trigger, main?.querySelector('h1'), main]) {
    if (!(target instanceof HTMLElement) || target === document.body) continue
    target.focus()
    // It does not take the focus when it is gone, disabled or not focusable.
    if (document.activeElement === target) return
  }
}

// Closing is a navigation: leaving the create/edit route unmounts the drawer.
async function close() {
  await router.push(props.closeTo)
}

// Vuetify's drawer has no Escape key. A list or menu that Escape closes first
// stops it (`SelectField`), or it comes from a menu outside the drawer.
useEventListener(document, 'keydown', (event: KeyboardEvent) => {
  if (event.key !== 'Escape' || event.defaultPrevented) return
  const target = event.target as Element | null
  if (target?.closest?.('.v-overlay-container')) return
  void close()
})

defineExpose({ close })
</script>

<template>
  <v-navigation-drawer
    :id="id"
    :model-value="open"
    :persistent="form?.dirty.value"
    :width="width"
    class="detail-drawer"
    tag="div"
    role="dialog"
    aria-modal="true"
    :aria-labelledby="`${id}-title`"
    @update:model-value="!$event && close()"
  >
    <template #prepend>
      <div class="d-flex align-center ga-2 pa-3">
        <h2
          :id="`${id}-title`"
          class="flex-grow-1 text-title-large"
          tabindex="-1"
        >
          {{ title }}
        </h2>
        <v-btn
          :icon="mdiClose"
          variant="text"
          size="small"
          :aria-label="$t('common.close')"
          @click="close"
        />
      </div>
    </template>
    <div class="pa-3">
      <PlaceholderCard v-if="loading" />
      <slot v-else />
    </div>
    <template #append>
      <div class="detail-drawer-footer d-flex justify-end ga-2 pa-3">
        <slot
          name="footer"
          :close="close"
        />
      </div>
    </template>
  </v-navigation-drawer>
</template>

<style scoped>
/* CSS kept: Vuetify has no outline utility. The title takes the focus when the
   drawer opens, so that screen readers start there; it is not a control, so no
   focus ring. */
.detail-drawer h2:focus {
  outline: none;
}
</style>
