<script setup lang="ts">
import { computed, useTemplateRef } from 'vue'
import { BAlert, BButton, BSpinner } from 'bootstrap-vue-next'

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
  {
    /** Listen to `retry` to show a Retry button on an unreachable or error state. */
    onRetry?: () => void
  } & (
    | {
        state?: 'loading'
        /** Defaults to "Loading…". */
        message?: string
      }
    | { state: 'empty' | 'unreachable' | 'error'; message: string }
  )
>()
defineSlots<{
  /** Under the message: links, or buttons with the `secondary` variant (see `Notice`). */
  actions?(): unknown
}>()

const variants = { empty: 'secondary', unreachable: 'warning', error: 'danger' } as const
const variant = computed(() =>
  props.state && props.state !== 'loading' ? variants[props.state] : undefined
)
const isError = computed(() => props.state === 'unreachable' || props.state === 'error')
const canRetry = computed(() => isError.value && props.onRetry !== undefined)

const root = useTemplateRef<HTMLElement>('root')
function retry() {
  // Before the state changes and the button goes, which would lose the focus.
  root.value?.focus({ preventScroll: true })
  props.onRetry?.()
}
</script>

<template>
  <div
    ref="root"
    tabindex="-1"
  >
    <div role="status">
      <p
        v-if="state === 'loading'"
        class="d-flex align-items-center gap-2 text-body-secondary"
      >
        <BSpinner
          small
          aria-hidden="true"
        />
        {{ message ?? $t('common.loading') }}
      </p>
    </div>
    <!--
      bootstrap-vue-next 1.5.0 bug: BAlert is always a live region and a tab stop (tabindex="0").
      `is-status` makes it a polite one; the key announces a change of state as a new alert.
    -->
    <BAlert
      v-if="variant"
      :key="state"
      :model-value="true"
      :variant="variant"
      :is-status="!isError"
      class="mb-3"
    >
      <p class="mb-0">{{ message }}</p>
      <div
        v-if="canRetry || $slots.actions"
        class="d-flex flex-wrap gap-2 mt-2"
      >
        <BButton
          v-if="canRetry"
          variant="secondary"
          size="sm"
          @click="retry"
        >
          {{ $t('common.retry') }}
        </BButton>
        <slot name="actions" />
      </div>
    </BAlert>
  </div>
</template>
