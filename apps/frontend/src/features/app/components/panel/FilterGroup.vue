<script setup lang="ts">
import { ref, useId } from 'vue'
import { mdiChevronDown, mdiChevronUp } from '@mdi/js'

/** Titled group of filter controls, optionally collapsible. */
const props = defineProps<{ title: string; collapsible?: boolean }>()
const open = ref(true)
const bodyId = useId()
</script>

<template>
  <section class="filter-group py-2 border-b">
    <h2 class="text-body-small font-weight-semibold mb-0">
      <v-btn
        v-if="props.collapsible"
        variant="text"
        class="pa-0 w-100 d-flex justify-space-between align-center text-decoration-none"
        :aria-expanded="open"
        :aria-controls="bodyId"
        @click="open = !open"
      >
        {{ title }}
        <v-icon
          :icon="open ? mdiChevronUp : mdiChevronDown"
          aria-hidden="true"
        />
      </v-btn>
      <template v-else>{{ title }}</template>
    </h2>
    <div
      v-show="open"
      :id="bodyId"
      class="pt-1"
    >
      <slot />
    </div>
  </section>
</template>
