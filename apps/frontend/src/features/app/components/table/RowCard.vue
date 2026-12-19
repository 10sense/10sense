<script setup lang="ts" generic="T">
import type { RowCard } from './useRowCard'

/**
 * The popup card of the row that `card` (`useRowCard`) has open, under the
 * row's header cell. It describes the row (the row link's aria-describedby),
 * and does not take the focus.
 */
defineProps<{ card: RowCard<T> }>()
defineSlots<{ default(props: { row: T }): unknown }>()
</script>

<template>
  <v-menu
    v-if="card.open.value"
    :key="card.open.value.key"
    :model-value="true"
    :target="card.open.value.anchor"
    location="bottom start"
    :close-on-content-click="false"
    :capture-focus="false"
    @update:model-value="(open: boolean) => open || card.hide()"
  >
    <v-card
      :id="card.id"
      role="tooltip"
      max-width="24rem"
      class="pa-3"
      @pointerenter="card.keep"
      @pointerleave="card.leave"
    >
      <slot :row="card.open.value.row" />
    </v-card>
  </v-menu>
</template>
