<script setup lang="ts">
/**
 * A settings form's submit button. Busy, it is not natively disabled, as that
 * would lose the keyboard focus. The form shows the progress by fading its fields.
 */
defineProps<{ busy: boolean; disabled?: boolean; label?: string }>()
</script>

<template>
  <v-btn
    type="submit"
    color="primary"
    variant="flat"
    :disabled="disabled"
    :aria-disabled="busy ? 'true' : undefined"
    :class="{ 'v-btn--disabled pointer-events-auto': busy }"
  >
    {{ label ?? $t('common.save') }}
  </v-btn>
</template>
