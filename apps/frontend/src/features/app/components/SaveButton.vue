<script setup lang="ts">
/**
 * A form's submit button: of a settings form, or in a drawer's footer, where
 * `form` (passed on to the button) names the form it submits. Busy, it is not
 * natively disabled, as that would lose the keyboard focus.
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
