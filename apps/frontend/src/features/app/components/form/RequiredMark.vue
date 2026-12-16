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
    class="required-mark ms-1"
    :class="{ 'required-mark-filled': filled }"
    aria-hidden="true"
    >*</span
  ><span class="d-sr-only">{{ $t('app.form.required') }}</span>
</template>

<style scoped>
.required-mark {
  color: rgb(var(--v-theme-error));
  font-weight: 700;
  font-size: 1.15em;
  line-height: 1;
}

.required-mark-filled {
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
  font-weight: 400;
}
</style>
