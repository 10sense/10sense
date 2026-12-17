<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import { storeToRefs } from 'pinia'
import { useDisplay } from 'vuetify'
import { useTranslation } from 'i18next-vue'
import { instancesPath } from '@/features/multiadmin/paths'
import { handlePendingNotices } from '@/lib/pendingNotice'
import AppTopBar from '../components/AppTopBar.vue'
import ConnectionLostOverlay from '../components/ConnectionLostOverlay.vue'
import NavRail from '../components/NavRail.vue'
import SectionDrawer from '../components/SectionDrawer.vue'
import SystemStatusBanner from '../components/SystemStatusBanner.vue'
import { pushPendingNotice } from '../composables/pendingChanges'
import { sectionForPath, sectionKey } from '../sections'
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
const shell = useShellStore()
// While the firewall does not answer, the page waits under an overlay, out of reach.
const connection = useConnectionStore()
const outage = computed(() => connection.outage !== null)
// The parent of every tab: what a tab saves goes to the pending-changes store.
onBeforeUnmount(handlePendingNotices(pushPendingNotice))
const { t } = useTranslation()
// The rail leads to one firewall's pages; managing instances is not one of them.
const showRail = computed(
  () => route.path !== instancesPath && !route.path.startsWith(`${instancesPath}/`)
)

const hasSection = computed(() => route.matched.some((record) => !!record.components?.section))
const section = computed(() => sectionForPath(route.path))
const sectionLabel = computed(() =>
  section.value ? t(sectionKey(section.value.id, 'navigation')) : ''
)

// Below md the section drawer lies over the page (Vuetify's mobile drawer): closed
// until the menu button opens it, and again on another page or width. From md up it
// sits beside the content, open unless the user closed it (remembered).
const { mdAndUp } = useDisplay()
const mobile = computed(() => !mdAndUp.value)
const mobileOpen = ref(false)
watch(mobile, () => (mobileOpen.value = false))
const sectionOpen = computed({
  get: () => (mobile.value ? mobileOpen.value : !shell.sectionNavHidden),
  set: (open: boolean) => {
    if (mobile.value) mobileOpen.value = open
    else shell.sectionNavHidden = !open
  },
})
const sectionToggleLabel = computed(() =>
  t(sectionOpen.value ? 'app.panel.hide' : 'app.panel.show', { panel: sectionLabel.value })
)
</script>

<template>
  <a
    class="skip-link bg-primary rounded px-4 py-2"
    href="#main-content"
    >{{ $t('app.skip_to_content') }}</a
  >

  <!-- A Vuetify layout: the top bar, then the drawers from the left, and the
       main content in the room they leave. The document scrolls. -->
  <v-app-bar
    tag="div"
    :height="48"
    flat
    border="b"
  >
    <!-- Vuetify's app bar anatomy: the drawer's button on the far left. -->
    <template
      v-if="hasSection && section"
      #prepend
    >
      <v-app-bar-nav-icon
        :aria-label="sectionToggleLabel"
        :title="sectionToggleLabel"
        :aria-expanded="sectionOpen"
        aria-controls="section-nav"
        @click="sectionOpen = !sectionOpen"
      />
    </template>
    <AppTopBar class="flex-grow-1" />
  </v-app-bar>
  <NavRail v-if="showRail" />
  <SectionDrawer
    v-if="hasSection && section"
    id="section-nav"
    v-model="sectionOpen"
    :mobile="mobile"
    :label="sectionLabel"
  >
    <RouterView name="section" />
  </SectionDrawer>
  <v-main
    id="main-content"
    tabindex="-1"
    class="shell-main d-flex flex-column"
  >
    <!-- Fills the room down to the window's bottom: the connection overlay covers it. -->
    <div class="shell-content position-relative flex-grow-1">
      <div :inert="outage || undefined">
        <v-alert
          v-if="unauthorized"
          type="error"
          class="mb-3"
        >
          {{ $t('errors.unauthorized') }}
        </v-alert>
        <SystemStatusBanner />
        <RouterView />
      </div>
      <ConnectionLostOverlay />
    </div>
  </v-main>
  <RouterView name="detail" />
</template>

<style scoped>
.shell-main:focus {
  outline: none;
}
/* v-main's own padding is the room the bar and drawers take. */
.shell-content {
  padding: 1rem 1.5rem;
}
</style>
