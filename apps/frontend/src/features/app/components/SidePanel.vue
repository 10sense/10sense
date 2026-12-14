<script setup lang="ts">
import { computed } from 'vue'
import { useTranslation } from 'i18next-vue'
import { FontAwesomeIcon } from '@fortawesome/vue-fontawesome'
import { faAnglesLeft, faAnglesRight } from '@fortawesome/free-solid-svg-icons'
import { useShellStore } from '../stores/shellStore'
import { BButton } from 'bootstrap-vue-next'

/** Frame for tier 1 and tier 2: fixed width, collapsible to a thin strip. */
const props = defineProps<{
  /** Key the collapsed state is remembered under. */
  panelKey: string
  /** Accessible name of the panel. */
  label: string
  width: string
}>()

const shell = useShellStore()
const collapsed = computed(() => shell.isCollapsed(props.panelKey))
const { t } = useTranslation()
// The panel's own name (a title, not a sentence part) fills the sentence.
const toggleLabel = computed(() =>
  collapsed.value
    ? t('app.panel.show', { panel: props.label })
    : t('app.panel.hide', { panel: props.label })
)
const contentId = computed(() => `panel-${props.panelKey.replace(/[^a-z0-9-]/gi, '-')}`)
</script>

<template>
  <aside
    class="side-panel border-end"
    :class="{ collapsed }"
    :style="{ width: collapsed ? undefined : width }"
    :aria-label="label"
  >
    <BButton
      variant="outline-secondary"
      size="sm"
      class="panel-toggle"
      :aria-expanded="!collapsed"
      :aria-controls="contentId"
      :aria-label="toggleLabel"
      :title="toggleLabel"
      @click="shell.setCollapsed(panelKey, !collapsed)"
    >
      <FontAwesomeIcon
        :icon="collapsed ? faAnglesRight : faAnglesLeft"
        aria-hidden="true"
      />
    </BButton>
    <div
      v-show="!collapsed"
      :id="contentId"
      class="panel-content"
    >
      <slot />
    </div>
  </aside>
</template>

<style scoped>
.side-panel {
  position: relative;
  flex-shrink: 0;
  display: flex;
  flex-direction: column;
  min-height: 0;
}
.side-panel.collapsed {
  width: 2.25rem;
}
.panel-content {
  flex: 1;
  overflow-y: auto;
  padding: 0.75rem;
}
.panel-toggle {
  position: absolute;
  top: 0.75rem;
  right: 0.25rem;
  z-index: 1;
  padding: 0.1rem 0.35rem;
  font-size: 0.75rem;
}
/* Leaves room for the toggle in the top-right corner. */
.panel-content > :deep(:first-child) {
  margin-right: 2rem;
}
</style>
