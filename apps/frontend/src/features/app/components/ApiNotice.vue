<script setup lang="ts">
/**
 * Says that the firewall has no API for a tab, a card or a single control,
 * which is therefore shown disabled. The default slot replaces the text.
 *
 * Give it an `id` and point the disabled control (or its fieldset) to it with
 * aria-describedby. Static: a note, not a live region.
 * 
 * TODO: remove references to this from all call sites when all known
 * API endpoints have been connected. this is a development time message
 * that must not surface once all forms are connected to the API via the
 * legacy layer or upstream.
 */
defineProps<{ level: 'tab' | 'card' | 'control'; id?: string }>()
defineSlots<{ default?(): unknown }>()
</script>

<template>
  <div
    v-if="level === 'control'"
    :id="id"
    class="text-body-small text-medium-emphasis mt-1"
  >
    <slot>{{ $t('settings.api_notice.control') }}</slot>
  </div>
  <v-alert
    v-else
    :id="id"
    color="warning"
    role="note"
    class="mb-3"
  >
    <slot>{{ $t(`settings.api_notice.${level}`) }}</slot>
  </v-alert>
</template>
