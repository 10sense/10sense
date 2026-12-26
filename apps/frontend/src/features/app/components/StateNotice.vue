<script setup lang="ts">
import { computed } from 'vue'

/**
 * What a page or drawer shows instead of its content: it is loading, has
 * nothing to show, could not reach the other end, or failed. Nothing is shown
 * without a `state`. Keep it mounted while the state changes, so that "Loading…"
 * appears in a live region that is already there.
 *
 * Errors are announced as alerts; an empty state is not. See `Notice` for a
 * message next to the content.
 */
const props = defineProps<
  | {
      state?: 'loading'
      /** Defaults to "Loading…". */
      message?: string
    }
  | { state: 'empty' | 'unreachable' | 'error'; message: string }
>()
defineSlots<{
  /** Under the message: links, or buttons with the `secondary` variant (see `Notice`). */
  actions?(): unknown
}>()

const colors = { empty: undefined, unreachable: 'warning', error: 'error' } as const
const color = computed(() =>
  props.state && props.state !== 'loading' ? colors[props.state] : undefined
)
const isError = computed(() => props.state === 'unreachable' || props.state === 'error')
</script>

<template>
  <div>
    <div role="status">
      <p
        v-if="state === 'loading'"
        class="d-flex align-center ga-2 text-medium-emphasis"
      >
        <v-progress-circular
          indeterminate
          size="16"
          width="2"
          aria-hidden="true"
        />
        {{ message ?? $t('common.loading') }}
      </p>
    </div>
    <!-- An error is an alert, an empty state a polite status. The key announces a change of state as a new one. -->
    <v-alert
      v-if="state && state !== 'loading'"
      :key="state"
      :color="color"
      :role="isError ? 'alert' : 'status'"
      class="mb-3"
    >
      <p class="mb-0">{{ message }}</p>
      <div
        v-if="$slots.actions"
        class="d-flex flex-wrap ga-2 mt-2"
      >
        <slot name="actions" />
      </div>
    </v-alert>
  </div>
</template>
