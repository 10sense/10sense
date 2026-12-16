<script setup lang="ts">
/**
 * The read-only values of a drawer card: a description list with each value
 * under its label, so that long values (fingerprints, names) get the full
 * width. `DetailList` is the two-column kind, for short values in a list row.
 * An item with a `time` (ms) shows how long ago that was instead of its value.
 * A `faded` one may be out of date. A `null` value is still loading: a
 * placeholder, read out as loading. `columns` sets the items side by side,
 * one column each, for a few short values.
 */
import { BPlaceholder } from 'bootstrap-vue-next'
import RelativeTime from '@/features/app/components/RelativeTime.vue'

defineProps<{
  items: [label: string, value: string | null, time?: number, faded?: boolean][]
  columns?: boolean
}>()
defineSlots<{
  /** More items after these, as `<dt>` and `<dd>` pairs styled like them, for a value with markup. */
  default?(): unknown
}>()
</script>

<template>
  <dl
    class="mb-3"
    :class="{ 'info-columns': columns }"
  >
    <template
      v-for="[label, value, time, faded] in items"
      :key="label"
    >
      <dt
        class="text-body-small font-weight-regular text-medium-emphasis"
        :class="{ 'opacity-50': faded }"
      >
        {{ label }}
      </dt>
      <dd
        class="mb-2 text-break"
        :class="{ 'opacity-50': faded }"
      >
        <RelativeTime
          v-if="time !== undefined"
          :time="time"
        />
        <template v-else-if="value === null">
          <BPlaceholder
            animation="glow"
            width="40"
            aria-hidden="true"
          /><span class="d-sr-only">{{ $t('common.loading') }}</span>
        </template>
        <template v-else>{{ value || '–' }}</template>
      </dd>
    </template>
    <slot />
  </dl>
</template>

<style scoped>
/* Each label above its value, one pair per column. */
.info-columns {
  display: grid;
  grid-auto-flow: column;
  grid-template-rows: auto auto;
  grid-auto-columns: 1fr;
  column-gap: 1rem;
}
</style>
