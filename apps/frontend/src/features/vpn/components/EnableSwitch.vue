<script setup lang="ts">
import { onMounted } from 'vue'
import { BFormCheckbox } from 'bootstrap-vue-next'
import ActionError from '@/features/settings/components/common/ActionError.vue'
import { useMessage } from '@/lib/useMessage'
import type { EnableSwitchSlice } from '../serviceSlices'

/** A protocol's "Enable …" switch, in the page's actions. */
const props = defineProps<{
  id: string
  label: string
  slice: EnableSwitchSlice
}>()

const { render } = useMessage()
onMounted(() => void props.slice.state.load())
</script>

<template>
  <div>
    <!-- Disabled, not hidden, until the firewall has answered. -->
    <BFormCheckbox
      :id="id"
      :model-value="slice.state.data === true"
      switch
      role="switch"
      :disabled="slice.state.data === null || slice.change.busy"
      :aria-describedby="slice.state.error ? `${id}-error` : undefined"
      @update:model-value="slice.change.run($event === true)"
    >
      {{ label }}
    </BFormCheckbox>
    <p
      v-if="slice.state.error"
      :id="`${id}-error`"
      class="small text-danger mb-0"
    >
      {{ render(slice.state.error) }}
    </p>
    <ActionError :action="slice.change" />
  </div>
</template>
