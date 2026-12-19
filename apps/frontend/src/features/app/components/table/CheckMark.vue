<script setup lang="ts">
import { mdiCheck } from '@mdi/js'

/**
 * A yes/no cell's content, inside the caller's `<td>`: a check mark when set,
 * nothing otherwise; Yes/No for screen readers.
 */
defineProps<{ checked: boolean }>()
</script>

<template>
  <v-icon
    v-if="checked"
    :icon="mdiCheck"
    aria-hidden="true"
  />
  <span class="d-sr-only">{{ checked ? $t('common.yes') : $t('common.no') }}</span>
</template>
