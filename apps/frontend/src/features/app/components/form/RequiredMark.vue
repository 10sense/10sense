<script setup lang="ts">
/**
 * Inside a field's label: an asterisk that says the field must have a value,
 * and the word for screen readers, which skip the asterisk. Strong while the
 * field is empty, muted once it is filled (as ServiceNow does): what is left to
 * fill in stands out, and the label keeps saying the field is required.
 */
defineProps<{ filled?: boolean }>()
</script>

<template>
  <span
    class="ms-1"
    :class="filled ? 'text-medium-emphasis font-weight-regular' : 'text-error font-weight-bold'"
    aria-hidden="true"
    >*</span
  ><span class="d-sr-only">{{ $t('app.form.required') }}</span>
</template>
