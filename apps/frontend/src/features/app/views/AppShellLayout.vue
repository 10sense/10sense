<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import { storeToRefs } from 'pinia'
import { useDisplay } from 'vuetify'
import { useTranslation } from 'i18next-vue'
import { instancesPath } from '@/features/multiadmin/paths'
import { multiMode } from '@/lib/mode'
import ReconfigureOrchestrator from '../reconfigure/ReconfigureOrchestrator.vue'
import AppTopBar from '../components/shell/AppTopBar.vue'
import ConnectionLostOverlay from '../components/shell/ConnectionLostOverlay.vue'
import PluginMissingOverlay from '../components/shell/PluginMissingOverlay.vue'
import NavRail from '../components/shell/NavRail.vue'
import SectionDrawer from '../components/shell/SectionDrawer.vue'
import SystemStatusBanner from '../components/shell/SystemStatusBanner.vue'
import { useAccess } from '../composables/useAccess'
import { useHealthcheck } from '../composables/useHealthcheck'
import { useUpdateAvailability } from '../composables/useUpdateAvailability'
import { sectionForPath, sectionKey } from '../sections'
import NoAccess from './NoAccess.vue'
import { useAppStore } from '../stores/appStore'
import { useConnectionStore } from '../stores/connectionStore'
import { useShellStore } from '../stores/shellStore'

/**
 * Vuetify's layout: the top bar, the rail (tier 0), the section drawer (tier 1),
 * the main content, and the detail drawer (D) over them all. The section drawer
 * and D are named router views; a route that doesn't provide one doesn't get it.
 */
const route = useRoute()
const { unauthorized } = storeToRefs(useAppStore())
const { downtimeExpected } = storeToRefs(useConnectionStore())
const shell = useShellStore()
const { t } = useTranslation()
// One firewall: watch whether it answers, and whether it is back after a reboot,
// and what its update status offers.
if (!multiMode) {
  useHealthcheck()
  useUpdateAvailability()
}
// The rail leads to one firewall's pages; managing instances is not one of them.
const showRail = computed(
  () => route.path !== instancesPath && !route.path.startsWith(`${instancesPath}/`)
)

// The page on screen, or that the user has no access to it.
const { allows, opens } = useAccess()
const allowed = computed(() => allows(route))

const section = computed(() => sectionForPath(route.path))
const hasSection = computed(
  () =>
    route.matched.some((record) => !!record.components?.section) &&
    (!section.value || opens(`/${section.value.id}`))
)
const sectionLabel = computed(() =>
  section.value ? t(sectionKey(section.value.id, 'navigation')) : ''
)

// Below md the section drawer lies over the page (Vuetify's mobile drawer): closed
// until the menu button opens it, and again on another page or width. From md up it
// stays beside the content, full or collapsed into a rail (remembered); the menu
// button switches between the two.
const { mdAndUp } = useDisplay()
const mobile = computed(() => !mdAndUp.value)
const mobileOpen = ref(false)
watch(mobile, () => (mobileOpen.value = false))
const sectionOpen = computed({
  get: () => !mobile.value || mobileOpen.value,
  set: (open: boolean) => {
    if (mobile.value) mobileOpen.value = open
  },
})
const sectionRail = computed(() => !mobile.value && shell.sectionNavRail)
// Shown in full: open on mobile, not a rail beside the content.
const sectionFull = computed(() => (mobile.value ? mobileOpen.value : !shell.sectionNavRail))
function toggleSection() {
  if (mobile.value) mobileOpen.value = !mobileOpen.value
  else shell.sectionNavRail = !shell.sectionNavRail
}
const sectionToggleLabel = computed(() => {
  const [shown, hidden] = mobile.value
    ? (['app.panel.hide', 'app.panel.show'] as const)
    : (['app.panel.collapse', 'app.panel.expand'] as const)
  return t(sectionFull.value ? shown : hidden, { panel: sectionLabel.value })
})
</script>

<template>
  <ReconfigureOrchestrator>
    <!-- A Vuetify layout: the rail the full height (its `order`), the top bar beside
       it, the section drawer under the bar, and the main content in the room they
       leave. The document scrolls. -->
    <v-app-bar
      :height="48"
      color="surface-light"
      flat
      border="b"
    >
      <!-- Vuetify's app bar anatomy: the drawer's button on the far left. Before it
         the skip link, the first thing Tab reaches: out of sight until it has the
         focus, then in the bar. -->
      <template #prepend>
        <v-btn
          class="d-sr-only-focusable"
          href="#main-content"
          color="primary"
          variant="flat"
          :text="$t('app.skip_to_content')"
        />
        <v-app-bar-nav-icon
          v-if="hasSection && section"
          :aria-label="sectionToggleLabel"
          :title="sectionToggleLabel"
          :aria-expanded="sectionFull"
          aria-controls="section-nav"
          @click="toggleSection"
        />
      </template>
      <AppTopBar />
    </v-app-bar>
    <NavRail v-if="showRail" />
    <SectionDrawer
      v-if="hasSection && section"
      id="section-nav"
      v-model="sectionOpen"
      :mobile="mobile"
      :rail="sectionRail"
      :label="sectionLabel"
    >
      <RouterView name="section" />
    </SectionDrawer>
    <v-main
      id="main-content"
      tabindex="-1"
      class="shell-main"
    >
      <v-container
        fluid
        class="px-6"
      >
        <v-alert
          v-if="unauthorized"
          type="error"
          class="mb-3"
        >
          {{ $t('errors.unauthorized') }}
        </v-alert>
        <SystemStatusBanner />
        <RouterView v-if="allowed" />
        <NoAccess v-else />
      </v-container>
    </v-main>
    <RouterView
      v-if="allowed"
      name="detail"
    />
    <!-- Not while a reboot shows its own progress: mounted again after it, fresh. -->
    <ConnectionLostOverlay v-if="!downtimeExpected" />
    <PluginMissingOverlay />
  </ReconfigureOrchestrator>
</template>

<style scoped>
/* `v-main` takes the focus only as the skip link's target (tabindex -1), and a
   click anywhere in the page would focus it too: no ring around the whole page.
   Vuetify has no utility for the outline. */
.shell-main:focus {
  outline: none;
}
</style>
