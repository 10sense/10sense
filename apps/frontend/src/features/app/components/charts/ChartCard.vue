<script setup lang="ts">
import { useId } from 'vue'
import type { Message } from '@shared/i18n/message'
import LoadErrorNotice from '../LoadErrorNotice.vue'

/**
 * The box of a chart: its title, with the chart's controls after it, over
 * what it draws, or a note that there is no data. Why the data did not load
 * floats over what is drawn, which stays as it was: a chart that polls goes
 * on under it. It is in place of the note, which has no room under it.
 */
const {
  title,
  busy = false,
  empty = false,
  error = null,
} = defineProps<{
  /** null while it is not known: a placeholder for it. */
  title: string | null
  /** Waiting for data, the first or again. */
  busy?: boolean
  /** A load said that there is no data. */
  empty?: boolean
  /** Why the data did not load: over what is drawn, until a load works. */
  error?: Message[] | null
}>()
defineSlots<{
  /** What is drawn: the chart, or its placeholder. As tall as a notice at least. */
  default(): unknown
  /** After the title. */
  controls?(): unknown
}>()

const titleId = useId()
</script>

<template>
  <section
    class="border rounded pa-4"
    :aria-labelledby="titleId"
    :aria-busy="busy || undefined"
  >
    <div class="d-flex flex-wrap align-center gc-2 gr-1 mb-2">
      <h2
        :id="titleId"
        class="text-body-large font-weight-semibold mb-0"
      >
        <!-- Says that it loads, by itself, while there is no title to read. As high as a title:
             a bone has a margin of 4 on every side and its own background; `ma-n4` and `color` take both away. -->
        <v-skeleton-loader
          :loading="title === null"
          type="heading"
          color="transparent"
          width="12rem"
          class="ma-n4"
        >
          {{ title }}
        </v-skeleton-loader>
      </h2>
      <slot name="controls" />
    </div>
    <template v-if="empty">
      <LoadErrorNotice
        v-if="error"
        :error="error"
      />
      <p
        v-else
        class="text-medium-emphasis mb-0"
      >
        {{ $t('app.charts.no_data') }}
      </p>
    </template>
    <!-- The overlay is as large as this box (`contained`). -->
    <div
      v-else
      class="position-relative"
    >
      <slot />
      <!-- Only the next load that works takes it away; the page scrolls and goes back as without it. -->
      <v-overlay
        :model-value="!!error"
        contained
        persistent
        no-click-animation
        :scrim="false"
        scroll-strategy="none"
        :close-on-back="false"
        z-index="1"
        class="align-center justify-center"
      >
        <!-- The notice is see-through: the page's colour under it keeps it readable over a plot.
             It ends with a margin, which the sheet takes back. -->
        <v-sheet
          color="background"
          rounded
          class="mb-n3"
        >
          <LoadErrorNotice :error="error" />
        </v-sheet>
      </v-overlay>
    </div>
  </section>
</template>
