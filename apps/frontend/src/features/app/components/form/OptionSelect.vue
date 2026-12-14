<script setup lang="ts">
import { computed, useTemplateRef } from 'vue'
import Multiselect from '@/features/app/components/multiselect'
import type { Option } from '@shared/zod/common.dto'

/**
 * A select with a search, without a label: for filters, next to a `<label for>`.
 * A small one is as wide as its longest option.
 */
const props = defineProps<{ id: string; options: Option[]; small?: boolean }>()
const model = defineModel<string>({ required: true })

const current = computed(() => props.options.find(({ value }) => value === model.value) ?? null)
const width = computed(() =>
  props.small
    ? `calc(${Math.max(4, ...props.options.map(({ label }) => label.length))}ch + 3.5rem)`
    : undefined
)

// Starts at the chosen option instead of the first, which Enter would choose.
const select = useTemplateRef<{ pointer: number }>('select')
function onOpen() {
  const at = props.options.findIndex(({ value }) => value === model.value)
  if (select.value) select.value.pointer = Math.max(0, at)
}
</script>

<template>
  <!-- Escape closes the list, not the drawer around it. -->
  <div
    :class="{ 'select-sm small': small }"
    :style="{ width }"
    @keydown.esc.stop
  >
    <Multiselect
      :id="id"
      ref="select"
      :model-value="current"
      :options="options"
      :custom-label="(option: Option) => option.label"
      track-by="value"
      :allow-empty="false"
      :show-labels="false"
      :max-height="240"
      :placeholder="current?.label ?? ''"
      @open="onOpen"
      @update:model-value="model = $event.value"
    >
      <template #noResult>{{ $t('app.multiselect.no_matches') }}</template>
      <template #noOptions>{{ $t('app.multiselect.no_options') }}</template>
    </Multiselect>
  </div>
</template>

<style scoped lang="scss" src="@/features/app/components/multiselect/field.scss"></style>
