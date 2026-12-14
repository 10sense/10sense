<script setup lang="ts">
import { computed, useTemplateRef } from 'vue'
import Multiselect from '@/features/app/components/multiselect'

/** One value of `options`; a small one is as wide as its longest option. */
const props = defineProps<{ id: string; options: string[]; small?: boolean }>()
const model = defineModel<string>({ required: true })

const width = computed(() =>
  props.small
    ? `calc(${Math.max(...props.options.map((option) => option.length))}ch + 3.5rem)`
    : undefined
)

// Starts at the chosen option instead of the first, which Enter would choose.
const select = useTemplateRef<{ pointer: number }>('select')
function onOpen() {
  if (select.value) select.value.pointer = Math.max(0, props.options.indexOf(model.value))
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
      :model-value="model"
      :options="options"
      :allow-empty="false"
      :show-labels="false"
      :max-height="240"
      :placeholder="model"
      @open="onOpen"
      @update:model-value="model = $event"
    >
      <template #noResult>No matches.</template>
    </Multiselect>
  </div>
</template>

<style scoped lang="scss" src="@/features/app/components/multiselect/field.scss"></style>
