<script setup lang="ts">
/**
 * The frame of a page of tabs, as the parent route of its tabs: the title, the
 * pending-changes button and the page's controls, the tabs, and the tab
 * inside, with its drawers. It stays mounted from tab to tab; only the tab
 * changes. The tab's frame component (e.g. `ServicePage`) sees it and leaves
 * the title and tabs to it, sending its buttons here.
 */
import { provide, useId, useTemplateRef } from 'vue'
import PanelTabs from '@/features/app/components/panel/PanelTabs.vue'
import PageActions from '@/features/app/components/PageActions.vue'
import PendingChangesButton from '@/features/app/components/PendingChangesButton.vue'
import { pageFrameKey } from '@/features/app/composables/pageFrame'
import { offerPendingChanges } from '@/features/app/composables/pendingChanges'

const props = defineProps<{
  title: string
  /** Accessible name of the tab bar. */
  views: string
  tabs: { label: string; to: string }[]
  /** The section of the pending changes, e.g. `services:unbound`: the tabs offer theirs. */
  scope: string
}>()
defineSlots<{
  /** Next to the pending-changes button, e.g. the service's controls. */
  controls?(): unknown
}>()

const heading = useTemplateRef<HTMLElement>('heading')
const actionsId = useId()
provide(pageFrameKey, { actions: `#${actionsId}`, heading: () => heading.value })

// The section stays on screen through a tab that offers nothing to apply.
offerPendingChanges(props.scope, () => undefined)
</script>

<template>
  <div>
    <div class="d-flex flex-wrap align-center justify-space-between ga-2 mb-3">
      <h1
        ref="heading"
        class="text-title-large mb-0"
        tabindex="-1"
      >
        {{ title }}
      </h1>
      <div class="d-flex flex-wrap align-center ga-2">
        <PendingChangesButton />
        <slot name="controls" />
      </div>
    </div>
    <div class="d-flex flex-wrap align-start gc-3">
      <PanelTabs
        v-if="tabs.length > 0"
        :label="views"
        :tabs="tabs"
      />
      <!-- The tab's buttons come here (Teleport). -->
      <PageActions :id="actionsId" />
    </div>
    <RouterView />
    <RouterView name="detail" />
  </div>
</template>
