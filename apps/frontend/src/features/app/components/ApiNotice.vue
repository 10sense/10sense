<script setup lang="ts">
/**
 * Says that the firewall has no API for a tab or a card, which is therefore
 * shown disabled: UI that no OPNsense version serves yet. (A missing os-10sense
 * plugin is the app shell's PluginMissingOverlay.) The default slot replaces the text.
 *
 * Give it an `id` and point the disabled control (or its fieldset) to it with
 * aria-describedby. Static: a note, not a live region.
 *
 * TODO: remove references to this from all call sites when all known
 * API endpoints have been connected. this is a development time message
 * that must not surface once all forms are connected to the API via the
 * legacy layer or upstream.
 */
defineProps<{ level: 'tab' | 'card'; id?: string }>()
defineSlots<{ default?(): unknown }>()
</script>

<template>
  <v-alert
    :id="id"
    color="warning"
    role="note"
    class="mb-3"
  >
    <slot>{{ $t(`settings.api_notice.${level}`) }}</slot>
  </v-alert>
</template>
