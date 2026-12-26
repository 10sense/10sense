<script setup lang="ts">
import { computed } from 'vue'
import { useDefaults } from 'vuetify'
import { dataColor } from '@/features/app/dataColors'
import { useInterfaceColors } from './interfaceColors'

/**
 * An interface's name as a chip, in the colour that the page gives it
 * (`provideInterfaceColors`), or a tint of the text's if it has none. Its look is the
 * `NetworkInterfaceLabel` defaults.
 */
const props = defineProps<{ name: string }>()

useDefaults()
const colors = useInterfaceColors()
const color = computed(() => {
  const slot = colors.value.get(props.name)
  return slot ? dataColor(slot).name : undefined
})
</script>

<template>
  <v-chip
    :color="color"
    :variant="color ? undefined : 'tonal'"
    >{{ name }}</v-chip
  >
</template>
