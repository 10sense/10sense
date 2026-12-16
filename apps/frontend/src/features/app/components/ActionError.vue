<script setup lang="ts">
import { onBeforeUnmount, onMounted, watch } from 'vue'
import { useRoute } from 'vue-router'
import { useMessage } from '@/lib/useMessage'
import type { ActionSlice } from '@/store/slices'

/**
 * Why an action (an `actionSlice` of a store) failed: in a card's `notice` slot,
 * next to the button, or above a table. Render it without a `v-if`, so that the
 * error appears in a live region that is already there. Without one on screen the
 * slice notifies the failure.
 *
 * The slice outlives the page. Its error goes when the user leaves the page or
 * opens another record's drawer, where it would be taken for that record's.
 */
const props = defineProps<{
  action: Pick<ActionSlice<[]>, 'error' | 'clear' | 'attach'>
}>()

const { render } = useMessage()
const route = useRoute()

watch(
  () => route.path,
  () => props.action.clear()
)
let detach: (() => void) | undefined
onMounted(() => (detach = props.action.attach()))
onBeforeUnmount(() => detach?.())
</script>

<template>
  <div role="alert">
    <v-alert
      v-if="action.error"
      color="error"
      role="none"
      class="mb-3"
    >
      {{ render(action.error) }}
    </v-alert>
  </div>
</template>
