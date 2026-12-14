<script setup lang="ts">
import { BButton, BSpinner } from 'bootstrap-vue-next'
import type { RevokedCount } from '../../stores/certificates/revokedCounts'

/**
 * The revoked-certificates cell of an authority's row. Its count arrives after the
 * row does (see `revokedCounts`), so the cell has a state for each step; a count
 * that failed says so in words and offers to try again.
 */
defineProps<{
  /** The authority's name, for the Retry button. */
  name: string
  hasList: boolean
  /** undefined: not asked for yet. */
  count: RevokedCount | undefined
}>()
defineEmits<{ retry: [] }>()
</script>

<template>
  <span
    v-if="!hasList"
    class="text-body-secondary"
  >
    {{ $t('settings.certificates.revocation.count.no_list') }}
  </span>
  <BSpinner
    v-else-if="!count || count.state === 'loading'"
    small
    :label="$t('settings.certificates.revocation.count.loading')"
  />
  <template v-else-if="count.state === 'failed'">
    <span class="text-body-secondary me-2">
      {{ $t('settings.certificates.revocation.count.failed') }}
    </span>
    <BButton
      variant="link"
      size="sm"
      class="p-0 align-baseline"
      :aria-label="$t('settings.certificates.revocation.count.retry_for', { name })"
      @click="$emit('retry')"
    >
      {{ $t('settings.certificates.revocation.count.retry') }}
    </BButton>
  </template>
  <template v-else>
    {{ $t('settings.certificates.revocation.count.done', { count: count.count }) }}
  </template>
</template>
