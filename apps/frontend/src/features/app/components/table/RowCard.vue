<script setup lang="ts" generic="T">
import { BPopover } from 'bootstrap-vue-next'
import type { RowCard } from './useRowCard'

/** The popup card of the row that `card` (`useRowCard`) has open. */
defineProps<{ card: RowCard<T> }>()
defineSlots<{ default(props: { row: T }): unknown }>()
</script>

<template>
  <BPopover
    v-if="card.open.value"
    :id="card.id"
    :key="card.open.value.key"
    :target="card.open.value.anchor"
    :model-value="true"
    manual
    placement="bottom-start"
    teleport-to="body"
    body-class="row-card"
  >
    <div
      @pointerenter="card.keep"
      @pointerleave="card.leave"
    >
      <slot :row="card.open.value.row" />
    </div>
  </BPopover>
</template>
