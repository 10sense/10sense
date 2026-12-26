<script setup lang="ts">
import {
  computed,
  nextTick,
  onBeforeUnmount,
  onMounted,
  onUnmounted,
  provide,
  ref,
  useId,
} from 'vue'
import { useRouter } from 'vue-router'
import { useDefaults, useDisplay } from 'vuetify'
import { mdiClose } from '@mdi/js'
import { holdsFocus, returnFocus, useDrawerEscape } from '../composables/modalDrawer'
import { useFormContext } from '../composables/useFormChecks'
import { keepsDrawer } from '../formStays'
import { leaveUnasked, useUnsavedChanges } from '../leaveGuard'
import { cardFrameKey } from './cardFrame'
import PlaceholderCard from './PlaceholderCard.vue'

/**
 * Tier D frame: a modal drawer on the right, over the list. Its look and the
 * focus trap are the `RouteDrawer` defaults.
 *
 * The route owns the open state: the drawer opens when a create/edit route
 * mounts it, and closing it navigates to `closeTo`. With unsaved edits
 * (`useFormChecks().dirty`, from the form in it) the close button, Escape, a
 * click beside the drawer and any navigation ask first (`installLeaveGuard`);
 * Cancel discards them. While the form saves (`saving`) the drawer waits for
 * the answer, which closes it or shows why not: its close button and Cancel are
 * disabled, Escape does nothing and a navigation elsewhere is refused.
 * Presentational only; the feature view supplies the fields and the footer
 * buttons.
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
  /** Its form is being saved: the edits are sent, so leaving it asks nothing. */
  saving?: boolean
}>()
defineSlots<{
  default?(): unknown
  /** The buttons: `cancel` discards unsaved edits, `close` asks about them first. */
  footer?(props: { close: () => Promise<void>; cancel: () => Promise<void> }): unknown
}>()

useDefaults()
// The cards in it sit under its title: small headings (`SectionCard`).
provide(cardFrameKey, 'drawer')

// The whole window up to sm; from md a fixed width, as side panels for a form have
// (Fluent 592, Atlassian 600, Carbon 640). In pixels: the drawer's width is a number
// (its slide and the layout use it).
const WIDTH = 600
const display = useDisplay()
const width = computed(() => (display.smAndDown.value ? display.width.value : WIDTH))

const router = useRouter()
const id = useId()
const open = ref(false)
/** Drawers without a form have no unsaved edits. */
const form = useFormContext()
const dirty = computed(() => form?.dirty.value ?? false)
useUnsavedChanges({
  dirty,
  saving: () => props.saving,
  stays: keepsDrawer,
  settledWithDrawer: true,
})

/** What opened the drawer; the body when that was its URL. */
let trigger: Element | null = null
let hadFocus = false

onMounted(async () => {
  trigger = document.activeElement
  open.value = true
  // A modal dialog takes the focus: its title, from which Tab goes on into it.
  await nextTick()
  document.getElementById(`${id}-title`)?.focus()
})

onBeforeUnmount(() => {
  hadFocus = holdsFocus(document.getElementById(id))
})

// Everything the navigation changes on the page has been changed by now.
onUnmounted(() => {
  if (hadFocus) returnFocus(trigger)
})

// Closing is a navigation: leaving the create/edit route unmounts the drawer.
async function close() {
  // The save closes it, or its failure needs the edits still there.
  if (props.saving) return
  await router.push(props.closeTo)
}

async function cancel() {
  if (props.saving) return
  await leaveUnasked(router, props.closeTo)
}

useDrawerEscape(() => void close())

defineExpose({ close, dirty })
</script>

<template>
  <v-navigation-drawer
    :id="id"
    :model-value="open"
    :width="width"
    class="route-drawer"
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
          :disabled="saving"
          @click="close"
        />
      </div>
    </template>
    <div class="pa-3">
      <PlaceholderCard v-if="loading" />
      <slot v-else />
    </div>
    <template #append>
      <div class="route-drawer-footer d-flex justify-end ga-2 pa-3">
        <slot
          name="footer"
          :close="close"
          :cancel="cancel"
        />
      </div>
    </template>
  </v-navigation-drawer>
</template>

<style scoped>
/* CSS kept: Vuetify has no outline utility. The title takes the focus when the
   drawer opens, so that screen readers start there; it is not a control, so no
   focus ring. */
.route-drawer h2:focus {
  outline: none;
}
</style>
