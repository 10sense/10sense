<script setup lang="ts">
import { computed } from 'vue'
import { dataColor } from '@/features/app/dataColors'
import { useInterfaceColors } from './interfaceColors'

/** An interface's name in its colour, or in grey if it has none. */
const props = defineProps<{ name: string }>()

/** After the name. */
defineSlots<{ default?(): unknown }>()

const colors = useInterfaceColors()
// Its theme colour's background class, which sets the text's colour on it too.
const bgClass = computed(() => {
  const slot = colors.value.get(props.name)
  return slot ? `bg-${dataColor(slot).name}` : 'bg-surface-variant'
})
</script>

<template>
  <span
    class="interface-badge d-inline-block rounded-pill px-2 text-label-medium font-weight-semibold"
    :class="bgClass"
    >{{ name }}<slot
  /></span>
</template>
