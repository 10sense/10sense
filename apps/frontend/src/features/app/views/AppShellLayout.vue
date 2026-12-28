<script setup lang="ts">
import { computed } from 'vue'
import { useRoute } from 'vue-router'
import { storeToRefs } from 'pinia'
import { mdiMenu } from '@mdi/js'
import { useTranslation } from 'i18next-vue'
import { instancesPath } from '@/features/multiadmin/paths'
import { multiMode } from '@/lib/mode'
import ReconfigureOrchestrator from '../reconfigure/ReconfigureOrchestrator.vue'
import DiscardDialog from '../components/DiscardDialog.vue'
import AppTopBar from '../components/shell/AppTopBar.vue'
import BugReportDrawer from '../components/shell/BugReportDrawer.vue'
import ConnectionLostOverlay from '../components/shell/ConnectionLostOverlay.vue'
import PluginMissingOverlay from '../components/shell/PluginMissingOverlay.vue'
import NavBar from '../components/shell/NavBar.vue'
import NavRail from '../components/shell/NavRail.vue'
import SectionDrawer from '../components/shell/SectionDrawer.vue'
import SystemStatusBanner from '../components/shell/SystemStatusBanner.vue'
import { useAccess } from '../composables/useAccess'
import { useHealthcheck } from '../composables/useHealthcheck'
import { useSectionDrawer } from '../composables/useSectionDrawer'
import { useShellLayout } from '../composables/useShellLayout'
import { useUpdateAvailability } from '../composables/useUpdateAvailability'
import { sectionForPath, sectionKey } from '../sections'
import NoAccess from './NoAccess.vue'
import { useAppStore } from '../stores/appStore'
import { useBugReportStore } from '../stores/bugReportStore'
import { useConnectionStore } from '../stores/connectionStore'
import { useShellStore } from '../stores/shellStore'

/**
 * Vuetify's layout: the top bar, the sections (tier 0: the rail, or on small screens
 * the bar at the bottom), the section drawer (tier 1; modal up to md),
 * the main content, and the detail drawer (D) over them all. The section drawer
 * and D are named router views; a route that doesn't provide one doesn't get it.
 */
const route = useRoute()
const { unauthorized } = storeToRefs(useAppStore())
const { downtimeExpected } = storeToRefs(useConnectionStore())
const shell = useShellStore()
const bugReport = useBugReportStore()
const { t } = useTranslation()
// One firewall: watch whether it answers, and whether it is back after a reboot,
// and what its update status offers.
if (!multiMode) {
  useHealthcheck()
  useUpdateAvailability()
}
// The sections are one firewall's pages; managing instances is not one of them.
const showSections = computed(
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

const sectionTitle = computed(() => (section.value ? t(sectionKey(section.value.id, 'label')) : ''))

const { bottomBar } = useShellLayout()
const {
  modal: sectionModal,
  open: sectionOpen,
  rail: sectionRail,
  full: sectionFull,
  toggle: toggleSection,
  choose: chooseSection,
} = useSectionDrawer(() => hasSection.value)
// Under the modal drawer nothing takes the focus or is read out. Vuetify's focus trap
// alone lets Tab out after a `v-list`.
const covered = computed(() => hasSection.value && sectionModal.value && sectionOpen.value)
const sectionToggleLabel = computed(() => {
  const [shown, hidden] = sectionModal.value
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
      :inert="covered"
      :height="48"
      :color="shell.colors?.bar ?? 'surface-light'"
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
        <!-- Over the page the drawer is out of sight: the button names what it opens. -->
        <v-btn
          v-if="hasSection && sectionModal"
          size="small"
          :prepend-icon="mdiMenu"
          :text="sectionTitle"
          :aria-label="sectionToggleLabel"
          :aria-expanded="sectionFull"
          aria-controls="section-nav"
          @click="toggleSection"
        />
        <v-app-bar-nav-icon
          v-else-if="hasSection && section"
          :aria-label="sectionToggleLabel"
          :title="sectionToggleLabel"
          :aria-expanded="sectionFull"
          aria-controls="section-nav"
          @click="toggleSection"
        />
      </template>
      <AppTopBar />
    </v-app-bar>
    <template v-if="showSections">
      <NavBar
        v-if="bottomBar"
        :inert="covered"
      />
      <NavRail
        v-else
        :inert="covered"
        @choose="chooseSection"
      />
    </template>
    <SectionDrawer
      v-if="hasSection && section"
      id="section-nav"
      v-model="sectionOpen"
      :modal="sectionModal"
      :rail="sectionRail"
      :label="sectionLabel"
      :title="sectionTitle"
    >
      <RouterView name="section" />
    </SectionDrawer>
    <v-main
      id="main-content"
      :inert="covered"
      tabindex="-1"
      class="shell-main"
      :class="shell.colors && `bg-${shell.colors.page}`"
    >
      <v-container
        fluid
        class="px-4 px-md-6"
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
    <BugReportDrawer v-if="bugReport.isOpen" />
    <DiscardDialog />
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
