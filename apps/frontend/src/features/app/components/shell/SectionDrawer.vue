<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onUnmounted, ref, useId, watch } from 'vue'
import { useRoute } from 'vue-router'
import { useDefaults } from 'vuetify'
import { mdiClose } from '@mdi/js'
import { useShellStore } from '../../stores/shellStore'
import { holdsFocus, returnFocus, useDrawerEscape } from '../../composables/modalDrawer'

/**
 * Tier 1: the section's pages, the drawer beside the rail. The shell opens and
 * closes it and says when it is modal: then it lies over everything, with a scrim,
 * names its section and keeps the focus (the shell makes the rest inert). Beside the content it can be collapsed into
 * a rail of icons (Vuetify's rail variant), which flies out over the page on hover
 * (`expand-on-hover`) and while it has the focus. Its look is the `SectionDrawer`
 * defaults.
 */
const props = defineProps<{
  id: string
  /** Its accessible name. */
  label: string
  /** The section's name, shown at its head while modal. */
  title: string
  modal: boolean
  rail: boolean
}>()
const open = defineModel<boolean>({ required: true })

useDefaults()

const shell = useShellStore()

// Expanded over the page: Vuetify sets it on hover, the focus handlers for the keyboard.
const expanded = ref(false)
function focusOut(event: FocusEvent) {
  const drawer = event.currentTarget as HTMLElement
  if (!drawer.contains(event.relatedTarget as Node | null)) expanded.value = false
}

// As a rail, the group headings are left to screen readers: only icons show.
const collapsed = computed(() => props.rail && !expanded.value)
const railDefaults = computed(() =>
  collapsed.value ? { VListSubheader: { class: 'd-sr-only' } } : {}
)

// Modal: the focus goes in when it opens, and when it closes back to what opened it,
// or on to the page that was chosen in it.
const route = useRoute()
const closeId = useId()
const modalOpen = computed(() => props.modal && open.value)
let trigger: Element | null = null
let openedOn = ''
watch(
  modalOpen,
  async (isOpen, wasOpen) => {
    if (isOpen) {
      trigger = document.activeElement
      openedOn = route.path
      await nextTick()
      document.getElementById(closeId)?.focus()
    } else if (wasOpen && holdsFocus(document.getElementById(props.id))) {
      await nextTick()
      // On the same page it stays where it is scrolled to, also without a trigger (a swipe).
      if (route.path === openedOn) returnFocus(trigger, { preventScroll: true })
      else returnFocus(null)
    }
  },
  { immediate: true }
)
// Gone while open: on to a page without a section (Back).
let hadFocus = false
onBeforeUnmount(() => {
  hadFocus = modalOpen.value && holdsFocus(document.getElementById(props.id))
})
onUnmounted(() => {
  if (hadFocus) returnFocus(null)
})
useDrawerEscape(
  () => (open.value = false),
  () => modalOpen.value
)
</script>

<template>
  <!-- Modal, it comes first in the layout, as the detail drawer: over the rail and the bars.
       A swipe closes it but doesn't open it: a dialog or a record may be over the page. -->
  <v-navigation-drawer
    :id="id"
    v-model="open"
    v-model:expanded="expanded"
    :rail="rail"
    :mobile="modal"
    :order="modal ? -2 : 0"
    :retain-focus="modal"
    :touchless="!modalOpen"
    tag="nav"
    :color="shell.colors?.panel"
    :aria-label="label"
    @focusin="expanded = rail"
    @focusout="focusOut"
  >
    <template
      v-if="modal"
      #prepend
    >
      <div class="d-flex align-center ga-2 pa-3">
        <h2 class="flex-grow-1 text-title-large">{{ title }}</h2>
        <v-btn
          :id="closeId"
          :icon="mdiClose"
          variant="text"
          size="small"
          :aria-label="$t('common.close')"
          @click="open = false"
        />
      </div>
    </template>
    <v-defaults-provider :defaults="railDefaults">
      <slot />
    </v-defaults-provider>
  </v-navigation-drawer>
</template>
