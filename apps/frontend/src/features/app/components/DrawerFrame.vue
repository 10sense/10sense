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
import { useDefaults, useDisplay } from 'vuetify'
import { mdiClose } from '@mdi/js'
import { holdsFocus, returnFocus, useDrawerEscape } from '../composables/modalDrawer'
import { cardFrameKey } from './cardFrame'
import PlaceholderCard from './PlaceholderCard.vue'

/**
 * Tier D frame: a modal drawer on the right, over the page. Its look and the
 * focus trap are the `DrawerFrame` defaults.
 *
 * It is open while it is mounted. The close button, Escape and a click beside
 * it only ask to close (`close`): the parent decides, and unmounts it. A record's
 * drawer is a `RouteDrawer`, which does so by navigating.
 *
 * However the drawer closes, the focus goes back to what opened it, or to the
 * page's heading.
 */
defineProps<{
  title: string
  /** What it shows is not there yet: a placeholder card instead of its content. */
  loading?: boolean
  /** It cannot close now: the close button is disabled. */
  busy?: boolean
}>()
const emit = defineEmits<{ close: [] }>()
defineSlots<{
  default?(): unknown
  footer?(): unknown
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

const id = useId()
const open = ref(false)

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

// Everything that closing it changes on the page has been changed by now.
onUnmounted(() => {
  if (hadFocus) returnFocus(trigger)
})

useDrawerEscape(() => emit('close'))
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
    @update:model-value="!$event && emit('close')"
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
          :disabled="busy"
          @click="emit('close')"
        />
      </div>
    </template>
    <div class="pa-3">
      <PlaceholderCard v-if="loading" />
      <slot v-else />
    </div>
    <template #append>
      <div class="route-drawer-footer d-flex justify-end ga-2 pa-3">
        <slot name="footer" />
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
