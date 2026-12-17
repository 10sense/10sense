<script setup lang="ts">
import { computed, watch } from 'vue'
import { useRoute } from 'vue-router'
import ActionError from '@/features/app/components/ActionError.vue'
import { useMessage } from '@/lib/useMessage'
import type { EnableSwitchSlice } from '../serviceSlices'

/** A protocol's "Enable …" switch, in the page's actions. */
const props = defineProps<{
  id: string
  label: string
  slice: EnableSwitchSlice
}>()

const { render } = useMessage()

// Read on every tab it is shown on: it stays mounted from tab to tab (the page's
// actions), and the switch may have changed elsewhere. A tab's drawers share
// its view, so opening one reads nothing.
const route = useRoute()
const tab = computed(() => route.matched.at(-1)?.components?.default)
watch(tab, () => void props.slice.state.load(), { immediate: true })
</script>

<template>
  <div>
    <!-- Disabled, not hidden, until the firewall has answered. -->
    <v-switch
      :id="id"
      :model-value="slice.state.data === true"
      role="switch"
      :disabled="slice.state.data === null || slice.change.busy"
      :aria-describedby="slice.state.error ? `${id}-error` : undefined"
      @update:model-value="slice.change.run($event === true)"
      :label="label"
    />
    <p
      v-if="slice.state.error"
      :id="`${id}-error`"
      class="text-body-small text-error mb-0"
    >
      {{ render(slice.state.error) }}
    </p>
    <ActionError :action="slice.change" />
  </div>
</template>
