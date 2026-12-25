<script setup lang="ts" generic="T">
import type { DataSlice } from '@/store/slices'
import { useMessage } from '@/lib/useMessage'

/** One lookup of `AddressPanel`: what it found, or why there is nothing. */
defineProps<{
  title: string
  slice: Pick<DataSlice<T[], never>, 'data' | 'error'>
  permitted: boolean
  /** Says that nothing was found. */
  none: string
}>()
defineSlots<{ default(props: { found: T[] }): unknown }>()
const { render } = useMessage()
</script>

<template>
  <section>
    <hr class="my-2" />
    <h3 class="text-body-medium font-weight-semibold mb-1">{{ title }}</h3>
    <div role="status">
      <p
        v-if="!permitted"
        class="mb-0 text-medium-emphasis"
      >
        {{ $t('app.address_panel.not_permitted') }}
      </p>
      <template v-else-if="slice.error">
        <p
          v-for="(message, i) in slice.error"
          :key="i"
          class="mb-0 text-error"
        >
          {{ render(message) }}
        </p>
      </template>
      <p
        v-else-if="!slice.data"
        class="mb-0"
      >
        <v-spinner
          class="me-2"
          aria-hidden="true"
        />{{ $t('common.loading') }}
      </p>
      <p
        v-else-if="slice.data.length === 0"
        class="mb-0 text-medium-emphasis"
      >
        {{ none }}
      </p>
      <slot
        v-else
        :found="slice.data"
      />
    </div>
  </section>
</template>
