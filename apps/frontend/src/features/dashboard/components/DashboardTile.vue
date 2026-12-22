<script setup lang="ts">
import { computed, provide, useTemplateRef } from 'vue'
import { useTranslation } from 'i18next-vue'
import { useResizeObserver } from '@vueuse/core'
import { useGridStack } from 'gridstack/dist/vue'
import { useDashboardStore } from '../stores/dashboardStore'
import { MIN_W, widgetTypes } from '../widgets/registry'
import { tileKey } from '../widgets/tile'
import DashboardWidgetPlaceholder from './DashboardWidgetPlaceholder.vue'

/**
 * One grid item: the widget of the instance `id`, or a placeholder for a type
 * 10sense does not draw. The placeholder shows only while editing, so it can
 * be removed; otherwise its tile stays empty and takes no height.
 */
const props = defineProps<{ id: string }>()

const { t } = useTranslation()
const store = useDashboardStore()
const gridStack = useGridStack()

const instance = computed(() => store.instances.find((item) => item.id === props.id))
const type = computed(() => (instance.value ? widgetTypes[instance.value.type] : undefined))
const module = computed(() => (instance.value ? store.modules.get(instance.value.type) : undefined))

provide(tileKey, {
  title: computed(() =>
    type.value
      ? t(type.value.titleKey)
      : (module.value?.translations.title ?? instance.value?.type ?? '')
  ),
  linked: computed(() => !!module.value?.link),
  link: computed(() => (module.value?.link ? type.value?.route : undefined)),
  editing: computed(() => store.editing),
  columns: computed(
    () => (instance.value ? store.placement(instance.value).w : undefined) ?? MIN_W
  ),
  multiple: computed(() => !!module.value?.multiple && !!type.value),
  configurable: computed(() => !!type.value?.options),
  configure: () => (store.configuring = props.id),
  duplicate: () => store.duplicate(props.id),
  remove: () => store.remove(props.id),
})

// GridStack sizes a tile to its content only when told (upstream: `updateGrid`).
// It also watches the room GridStack gives it: the first sizing of a tile that
// grows from nothing (a placeholder shown for editing) comes out short, as
// GridStack takes the margins from the empty tile, and the next one corrects it.
const root = useTemplateRef<HTMLElement>('root')
const targets = computed(() => (root.value ? [root.value, root.value.parentElement] : []))
useResizeObserver(targets, () => {
  const item = root.value?.closest<HTMLElement>('.grid-stack-item')
  if (item) gridStack.grid?.resizeToContent(item)
})
</script>

<template>
  <!-- GridStack measures the content's first element. -->
  <div ref="root">
    <component
      :is="type.component"
      v-if="instance && type"
      :config="instance.widget ?? {}"
    />
    <DashboardWidgetPlaceholder
      v-else-if="instance && module && store.editing"
      :module="module.module"
    />
  </div>
</template>
