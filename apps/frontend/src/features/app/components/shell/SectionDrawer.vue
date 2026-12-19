<script setup lang="ts">
import { computed, ref } from 'vue'
import { useDefaults } from 'vuetify'

/**
 * Tier 1: the section's pages, the drawer beside the rail. The shell opens and
 * closes it (the top bar's menu button) and says when it is in mobile mode: then
 * it lies over the page, with a scrim, and closes on navigation. Beside the content
 * it can be collapsed into a rail of icons (Vuetify's rail variant), which flies
 * out over the page on hover (`expand-on-hover`) and while it has the focus. Its
 * look is the `SectionDrawer` defaults.
 */
const props = defineProps<{ label: string; mobile: boolean; rail: boolean }>()
const open = defineModel<boolean>({ required: true })

useDefaults()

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
</script>

<template>
  <v-navigation-drawer
    v-model="open"
    v-model:expanded="expanded"
    :rail="rail"
    :mobile="mobile"
    tag="nav"
    :aria-label="label"
    @focusin="expanded = rail"
    @focusout="focusOut"
  >
    <v-defaults-provider :defaults="railDefaults">
      <slot />
    </v-defaults-provider>
  </v-navigation-drawer>
</template>
