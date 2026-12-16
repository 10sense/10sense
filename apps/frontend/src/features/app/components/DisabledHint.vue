<script setup lang="ts">
/**
 * Says why the control in the slot is disabled, in a tooltip on hover or
 * keyboard focus. A disabled button gets neither, so with `hint` the tooltip
 * hangs on a wrapper that does; without, the slot renders alone. The wrapper
 * is named by the hint, so the tooltip is for the eye only.
 */
defineProps<{ hint?: string }>()
</script>

<template>
  <v-tooltip
    v-if="hint"
    :text="hint"
    location="top"
    :activator-props="{ 'aria-describedby': undefined }"
    aria-hidden="true"
  >
    <template #activator="{ props: activator }">
      <span
        v-bind="activator"
        class="d-inline-block"
        tabindex="0"
        :aria-label="hint"
      >
        <slot />
      </span>
    </template>
  </v-tooltip>
  <slot v-else />
</template>
