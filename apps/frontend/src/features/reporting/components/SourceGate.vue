<script setup lang="ts">
import { BButton } from 'bootstrap-vue-next'
import Notice from '@/features/settings/components/common/Notice.vue'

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
  <Notice
    v-else-if="isOn === false"
    variant="warning"
  >
    {{ text }}
    <template #actions>
      <BButton
        variant="primary"
        size="sm"
        :to="actionTo"
      >
        {{ actionLabel }}
      </BButton>
    </template>
  </Notice>
</template>
