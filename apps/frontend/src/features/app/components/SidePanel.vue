<script setup lang="ts">
import { computed } from 'vue'
import { useTranslation } from 'i18next-vue'
import { useDefaults } from 'vuetify'
import { mdiChevronDoubleLeft, mdiChevronDoubleRight } from '@mdi/js'
import { useShellStore } from '../stores/shellStore'

/**
 * Frame for tier 1 and tier 2: a drawer of fixed width, collapsible to a rail.
 * Its look is the `SidePanel` defaults.
 */
const props = defineProps<{
  /** Key the collapsed state is remembered under. */
  panelKey: string
  /** Accessible name of the panel (its landmark). */
  label: string
  /** In pixels. */
  width: number
  /** The landmark: `nav` for a section's navigation, `aside` for a page's tools. */
  tag: 'nav' | 'aside'
  /**
   * The content stays when collapsed, narrowed to the rail: a list whose
   * items show their icons. Otherwise collapsing hides it.
   */
  rail?: boolean
}>()

useDefaults()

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
  <v-navigation-drawer
    class="side-panel"
    :class="{ collapsed }"
    :rail="collapsed"
    :width="width"
    :tag="tag"
    :aria-label="label"
  >
    <template #prepend>
      <div class="d-flex justify-end pa-1">
        <v-btn
          :icon="collapsed ? mdiChevronDoubleRight : mdiChevronDoubleLeft"
          variant="text"
          size="small"
          :aria-expanded="!collapsed"
          :aria-controls="contentId"
          :aria-label="toggleLabel"
          :title="toggleLabel"
          @click="shell.setCollapsed(panelKey, !collapsed)"
        />
      </div>
    </template>
    <div
      v-show="rail || !collapsed"
      :id="contentId"
    >
      <slot />
    </div>
  </v-navigation-drawer>
</template>

<style scoped>
/* In the rail: the items' icons only, without the group headings and link markers. */
.side-panel.collapsed :deep(.v-list-subheader),
.side-panel.collapsed :deep(.v-list-item__append) {
  display: none;
}
</style>
