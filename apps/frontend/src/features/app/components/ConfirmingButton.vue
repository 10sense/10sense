<script setup lang="ts">
import { computed } from 'vue'
import { useTranslation } from 'i18next-vue'
import { BButton, type ButtonVariant } from 'bootstrap-vue-next'
import ConfirmPopover from './ConfirmPopover.vue'

/**
 * A button that asks first when it has a `title`: it emits `confirm` once the
 * user proceeds. Without one it emits `confirm` on click. While loading it is
 * disabled. Other attributes, `class` included, go to the button.
 */
const props = defineProps<{
  /** The confirmation's heading and text; complete strings from the caller. */
  title?: string
  message?: string
  /** The confirmation's proceed button; defaults to "Proceed". */
  confirmLabel?: string
  variant?: ButtonVariant
  loading?: boolean
  /** Defaults to "Loading…". */
  loadingText?: string
  /** Shows only the spinner while loading. */
  loadingFill?: boolean
  disabled?: boolean
}>()
const emit = defineEmits<{ confirm: [] }>()
defineSlots<{
  /** The label. */
  default(): unknown
}>()
defineOptions({ inheritAttrs: false })

const { t } = useTranslation()
const isDisabled = computed(() => props.disabled || props.loading)
const buttonProps = computed(() => ({
  variant: props.variant,
  loading: props.loading,
  loadingText: props.loadingText ?? t('common.loading'),
  loadingFill: props.loadingFill,
  disabled: isDisabled.value,
}))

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
      <BButton v-bind="{ ...$attrs, ...buttonProps, ...triggerAttrs }">
        <slot />
      </BButton>
    </template>
  </ConfirmPopover>
  <BButton
    v-else
    v-bind="{ ...$attrs, ...buttonProps }"
    @click="proceed"
  >
    <slot />
  </BButton>
</template>
