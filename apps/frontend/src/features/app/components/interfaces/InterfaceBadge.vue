<script setup lang="ts">
import { computed } from 'vue'
import { dataColor } from '@/features/app/dataColors'
import { useInterfaceColors } from './interfaceColors'

/** An interface's name in its colour, or in grey if it has none. */
const props = defineProps<{ name: string }>()

/** After the name. */
defineSlots<{ default?(): unknown }>()

const colors = useInterfaceColors()
const style = computed(() => {
  const slot = colors.value.get(props.name)
  if (!slot) return undefined
  const { color, text } = dataColor(slot)
  return { background: color, color: text }
})
</script>

<template>
  <span
    class="interface-badge d-inline-block rounded-pill px-2 text-label-medium font-weight-semibold"
    :class="{ 'bg-surface-variant': !style }"
    :style="style"
    >{{ name }}<slot
  /></span>
</template>
