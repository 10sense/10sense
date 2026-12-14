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

  <div class="shell">
    <AppTopBar />
    <div class="shell-body">
      <NavRail v-if="showRail" />
      <SidePanel
        v-if="hasSection && section"
        :panel-key="`section:${section?.id}`"
        :label="$t(sectionKey(section.id, 'navigation'))"
        width="var(--shell-section-w)"
      >
        <RouterView name="section" />
      </SidePanel>
      <SidePanel
        v-if="hasContext"
        :panel-key="`context:${pagePath}`"
        :label="$t('app.panel.page_tools')"
        width="var(--shell-context-w)"
      >
        <RouterView name="context" />
      </SidePanel>
      <main
        id="main-content"
        tabindex="-1"
        class="shell-main"
      >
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
      </main>
    </div>
    <RouterView name="detail" />
  </div>
</template>

<style scoped>
.shell {
  display: grid;
  grid-template-rows: var(--shell-top-h) minmax(0, 1fr);
  height: 100vh;
  min-width: 1280px;
}
.shell-body {
  display: flex;
  min-height: 0;
}
.shell-main {
  flex: 1;
  min-width: 0;
  overflow-y: auto;
  padding: 1rem 1.5rem;
}
.shell-main:focus {
  outline: none;
}
</style>
