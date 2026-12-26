<script setup lang="ts">
import type { RevokedCount } from '../stores/revokedCounts'

/**
 * The revoked-certificates cell of an authority's row. Its count arrives after the
 * row does (see `revokedCounts`), so the cell has a state for each step. It is empty
 * for a count that failed: the tab says why.
 */
defineProps<{
  hasList: boolean
  /** undefined: not asked for yet. */
  count: RevokedCount | undefined
}>()
</script>

<template>
  <span
    v-if="!hasList"
    class="text-medium-emphasis"
  >
    {{ $t('settings.certificates.revocation.count.no_list') }}
  </span>
  <v-spinner
    v-else-if="count?.state === 'loading'"
    :aria-label="$t('settings.certificates.revocation.count.loading')"
  />
  <template v-else-if="count?.state === 'done'">
    {{ $t('settings.certificates.revocation.count.done', { count: count.count }) }}
  </template>
</template>
