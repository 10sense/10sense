<script setup lang="ts">
import { computed } from 'vue'
import { useRoute } from 'vue-router'
import { storeToRefs } from 'pinia'
import { UseOnline } from '@vueuse/components'
import { BAlert } from 'bootstrap-vue-next'
import { instancesPath } from '@/features/multiadmin/paths'
import AppTopBar from '../components/AppTopBar.vue'
import NavRail from '../components/NavRail.vue'
import SidePanel from '../components/SidePanel.vue'
import SystemStatusBanner from '../components/SystemStatusBanner.vue'
import { sectionForPath, sectionKey } from '../sections'
import { useAppStore } from '../stores/appStore'

/**
 * T / 0 / 1 / 2 / L, with D as an overlay. Regions 1, 2 and D are named
 * router views; a route that doesn't provide one doesn't get that region.
 */
const route = useRoute()
const { unauthorized } = storeToRefs(useAppStore())
// The rail leads to one firewall's pages; managing instances is not one of them.
const showRail = computed(
  () => route.path !== instancesPath && !route.path.startsWith(`${instancesPath}/`)
)

function provides(view: 'section' | 'context'): boolean {
  return route.matched.some((record) => !!record.components?.[view])
}

const hasSection = computed(() => provides('section'))
const hasContext = computed(() => provides('context'))
const section = computed(() => sectionForPath(route.path))
// The page a create/edit route sits on, so the drawer keeps the page's panel state.
const pagePath = computed(() => route.path.replace(/\/(create|edit)(\/.*)?$/, ''))
</script>

<template>
  <a
    class="skip-link visually-hidden-focusable btn btn-primary"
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
    <AppTopBar class="flex-grow-1" />
  </v-app-bar>
  <v-navigation-drawer
    v-if="showRail"
    tag="div"
    permanent
    :width="56"
  >
    <NavRail />
  </v-navigation-drawer>
  <SidePanel
    v-if="hasSection && section"
    :panel-key="`section:${section?.id}`"
    :label="$t(sectionKey(section.id, 'navigation'))"
    :width="256"
    tag="nav"
    rail
  >
    <RouterView name="section" />
  </SidePanel>
  <SidePanel
    v-if="hasContext"
    :panel-key="`context:${pagePath}`"
    :label="$t('app.panel.page_tools')"
    :width="280"
    tag="aside"
  >
    <RouterView name="context" />
  </SidePanel>
  <v-main
    id="main-content"
    tabindex="-1"
    class="shell-main"
  >
    <div class="shell-content">
      <UseOnline v-slot="{ isOnline }">
        <div role="status">
          <p
            v-if="!isOnline"
            class="alert alert-warning"
          >
            {{ $t('errors.offline') }}
          </p>
        </div>
      </UseOnline>
      <!-- bootstrap-vue-next 1.5.0 bug: BAlert always sets tabindex="0" (an extra tab stop on a non-interactive element). -->
      <BAlert
        :model-value="unauthorized"
        variant="danger"
      >
        {{ $t('errors.unauthorized') }}
      </BAlert>
      <SystemStatusBanner />
      <RouterView />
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
