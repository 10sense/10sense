<script setup lang="ts">
import { BButton } from 'bootstrap-vue-next'

/**
 * A settings form's submit button. Busy, it is not natively disabled, as that
 * would lose the keyboard focus. The form shows the progress by fading its fields.
 */
defineProps<{ busy: boolean; disabled?: boolean; label?: string }>()
</script>

<template>
  <BButton
    type="submit"
    variant="primary"
    :disabled="disabled"
    :aria-disabled="busy ? 'true' : undefined"
    :class="{ 'disabled pe-auto': busy }"
  >
    {{ label ?? $t('common.save') }}
  </BButton>
</template>
