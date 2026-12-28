<script setup lang="ts">
import { computed, provide, useTemplateRef } from 'vue'
import { useElementSize } from '@vueuse/core'
import { useTranslation } from 'i18next-vue'
import { useDashboardStore } from '../stores/dashboardStore'
import { MIN_W, widgetTypes } from '../widgets/registry'
import { tileKey } from '../widgets/tile'
import DashboardWidgetPlaceholder from './DashboardWidgetPlaceholder.vue'

/**
 * One grid item: the widget of the instance `id`, or a placeholder for a type
 * 10sense does not draw. The placeholder always shows, as the tile keeps its
 * rows; while editing it can be removed.
 */
const props = defineProps<{ id: string }>()

const { t } = useTranslation()
const store = useDashboardStore()

const instance = computed(() => store.instances.find((item) => item.id === props.id))
const type = computed(() => (instance.value ? widgetTypes[instance.value.type] : undefined))
const module = computed(() => (instance.value ? store.modules.get(instance.value.type) : undefined))

const { width } = useElementSize(useTemplateRef<HTMLElement>('root'))

/** One object, so a widget without options does not see new ones at each render. */
const NO_OPTIONS = {}

provide(tileKey, {
  title: computed(() =>
    type.value
      ? t(type.value.titleKey)
      : (module.value?.translations.title ?? instance.value?.type ?? '')
  ),
  linked: computed(() => !!module.value?.link),
  link: computed(() => (module.value?.link ? type.value?.route : undefined)),
  editing: computed(() => store.editing),
  locked: computed(() => store.locked),
  width,
  columns: computed(
    () => (instance.value ? store.placement(instance.value).w : undefined) ?? MIN_W
  ),
  multiple: computed(() => !!module.value?.multiple && !!type.value),
  configurable: computed(() => !!type.value?.options),
  configure: () => (store.configuring = props.id),
  duplicate: () => store.duplicate(props.id),
  remove: () => store.remove(props.id),
})
</script>

<template>
  <!-- Fills the tile, whose height is set in rows. -->
  <div
    ref="root"
    class="h-100"
  >
    <component
      :is="type.component"
      v-if="instance && type"
      :config="instance.widget ?? NO_OPTIONS"
    />
    <DashboardWidgetPlaceholder
      v-else-if="instance && module"
      :module="module.module"
    />
  </div>
</template>
