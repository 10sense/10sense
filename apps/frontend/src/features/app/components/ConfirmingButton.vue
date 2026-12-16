<script setup lang="ts">
import { computed } from 'vue'
import ConfirmPopover from './ConfirmPopover.vue'

/**
 * A button that asks first when it has a `title`: it emits `confirm` once the
 * user proceeds. Without one it emits `confirm` on click. While loading it is
 * disabled, and shows only a spinner. Other attributes (`color`, `variant`,
 * `size`, `class`, …) go to the v-btn.
 */
const props = defineProps<{
  /** The confirmation's heading and text; complete strings from the caller. */
  title?: string
  message?: string
  /** The confirmation's proceed button; defaults to "Proceed". */
  confirmLabel?: string
  loading?: boolean
  disabled?: boolean
}>()
const emit = defineEmits<{ confirm: [] }>()
defineSlots<{
  /** The label. */
  default(): unknown
}>()
defineOptions({ inheritAttrs: false })

const isDisabled = computed(() => props.disabled || props.loading)
const buttonProps = computed(() => ({ loading: props.loading, disabled: isDisabled.value }))

// It may start loading, or become disabled, while the confirmation is open.
function proceed() {
  if (!isDisabled.value) emit('confirm')
}
</script>

<template>
  <ConfirmPopover
    v-if="title"
    :title="title"
    :message="message ?? ''"
    :confirm-label="confirmLabel"
    placement="top"
    @confirm="proceed"
  >
    <template #target="{ triggerAttrs }">
      <v-btn v-bind="{ ...$attrs, ...buttonProps, ...triggerAttrs }">
        <slot />
      </v-btn>
    </template>
  </ConfirmPopover>
  <v-btn
    v-else
    v-bind="{ ...$attrs, ...buttonProps }"
    @click="proceed"
  >
    <slot />
  </v-btn>
</template>
