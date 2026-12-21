<script setup lang="ts">
import { useId } from 'vue'
import { mdiClose, mdiContentCopy, mdiTune } from '@mdi/js'
import type { ResourceError } from '../composables/useResource'
import { useTile } from '../widgets/tile'

/**
 * The frame of one dashboard widget: its title (a link to its page), its load
 * states and, while the dashboard is edited, the tile's own actions. The title
 * and the actions come from the tile the widget sits in.
 */
withDefaults(defineProps<{ error?: ResourceError | null; loaded?: boolean }>(), {
  error: null,
  loaded: true,
})
defineSlots<{ default(): unknown }>()

const { title, link, editing, multiple, configurable, configure, duplicate, remove } = useTile()
const titleId = useId()
</script>

<template>
  <section
    class="border rounded pa-4 h-100"
    :aria-labelledby="titleId"
  >
    <div class="d-flex align-center ga-1 mb-2">
      <h2
        :id="titleId"
        class="text-title-large mb-0 me-auto"
      >
        <RouterLink
          v-if="link && !editing"
          :to="link"
          >{{ title }}</RouterLink
        >
        <template v-else>{{ title }}</template>
      </h2>
      <template v-if="editing">
        <v-btn
          v-if="configurable"
          :icon="mdiTune"
          :aria-label="$t('dashboard.actions.options', { title })"
          variant="text"
          size="small"
          @click="configure"
        />
        <v-btn
          v-if="multiple"
          :icon="mdiContentCopy"
          :aria-label="$t('dashboard.actions.duplicate', { title })"
          variant="text"
          size="small"
          @click="duplicate"
        />
        <v-btn
          :icon="mdiClose"
          :aria-label="$t('dashboard.actions.remove', { title })"
          variant="text"
          size="small"
          @click="remove"
        />
      </template>
    </div>
    <v-alert
      :model-value="!!error"
      color="error"
      class="mb-3"
    >
      {{ error === 'denied' ? $t('dashboard.errors.denied') : $t('dashboard.errors.load') }}
    </v-alert>
    <slot v-if="loaded" />
    <p
      v-else-if="!error"
      class="mb-0"
    >
      {{ $t('dashboard.loading') }}
    </p>
  </section>
</template>
