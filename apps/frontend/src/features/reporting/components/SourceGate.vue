<script setup lang="ts">
/**
 * Shows its content unless the firewall is known not to collect the data, then
 * how to make it do so. Until that is known the content shows its placeholders.
 */
defineProps<{
  /** undefined until it is known. */
  isOn: boolean | undefined
  text: string
  actionLabel: string
  actionTo: string
}>()
defineSlots<{ default(): unknown }>()
</script>

<template>
  <slot v-if="isOn !== false" />
  <v-service-gate v-else-if="isOn === false">
    {{ text }}
    <template #append>
      <v-btn
        color="primary"
        variant="flat"
        size="small"
        :to="actionTo"
      >
        {{ actionLabel }}
      </v-btn>
    </template>
  </v-service-gate>
</template>
