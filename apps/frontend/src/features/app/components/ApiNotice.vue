<script setup lang="ts">
import { BAlert, BFormText } from 'bootstrap-vue-next'

/**
 * Says that the firewall has no API for a tab, a card or a single control,
 * which is therefore shown disabled. The default slot replaces the text.
 *
 * Give it an `id` and point the disabled control (or its fieldset) to it with
 * aria-describedby.
 *
 * bootstrap-vue-next 1.5.0: BAlert always renders `role` ("alert", or
 * "status" with `is-status`), `aria-live` and `tabindex="0"`, so even a static
 * notice is a live region and a tab stop. `is-status` keeps it polite.
 */
defineProps<{ level: 'tab' | 'card' | 'control'; id?: string }>()
defineSlots<{ default?(): unknown }>()
</script>

<template>
  <BFormText
    v-if="level === 'control'"
    :id="id"
    class="d-block"
  >
    <slot>{{ $t('settings.api_notice.control') }}</slot>
  </BFormText>
  <BAlert
    v-else
    :id="id"
    :model-value="true"
    variant="warning"
    is-status
    class="mb-3"
  >
    <slot>{{ $t(`settings.api_notice.${level}`) }}</slot>
  </BAlert>
</template>
