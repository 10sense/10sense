<script setup lang="ts">
import { ref } from 'vue'
import { BPopover } from 'bootstrap-vue-next'

/**
 * Says why the control in the slot is disabled, in a popover on hover or
 * keyboard focus. A disabled button gets neither, so with `hint` the popover
 * hangs on a wrapper that does (Bootstrap's advice for disabled elements);
 * without, the slot renders alone.
 */
defineProps<{ hint?: string }>()

const open = ref(false)
</script>

<template>
  <BPopover
    v-if="hint"
    v-model="open"
    manual
    lazy
    placement="top"
  >
    <template #target>
      <span
        class="d-inline-block"
        tabindex="0"
        :aria-label="hint"
        @pointerenter="open = true"
        @pointerleave="open = false"
        @focus="open = true"
        @blur="open = false"
        @keydown.esc.stop="open = false"
      >
        <slot />
      </span>
    </template>
    {{ hint }}
  </BPopover>
  <slot v-else />
</template>
