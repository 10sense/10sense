<script setup lang="ts">
import { useId } from 'vue'
import { mdiChevronDown, mdiChevronRight } from '@mdi/js'

/** A section under a heading that opens and closes it, closed at first. */
defineProps<{ title: string }>()
defineSlots<{ default(): unknown }>()

const open = defineModel<boolean>('open', { default: false })
const id = useId()
</script>

<template>
  <section class="mb-2">
    <h3 class="text-body-large mb-0">
      <button
        type="button"
        class="bg-transparent border-0 pa-0 py-1 font-weight-semibold text-high-emphasis text-decoration-none d-inline-flex align-center ga-2"
        :aria-expanded="open"
        :aria-controls="id"
        @click="open = !open"
      >
        <v-icon
          :icon="open ? mdiChevronDown : mdiChevronRight"
          aria-hidden="true"
        />
        {{ title }}
      </button>
    </h3>
    <v-expand-transition>
      <div
        v-show="open"
        :id="id"
      >
        <slot />
      </div>
    </v-expand-transition>
  </section>
</template>
