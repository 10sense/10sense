<script setup lang="ts">
import { inject } from 'vue'
import { selectionKey } from './selection'

/**
 * One item's checkbox in the enclosing `SelectableList`. It has no visible
 * text: the caller labels it with a `<label :for="checkboxId(item)">` around
 * the item's name.
 */
defineProps<{ item: string }>()

const list = inject(selectionKey)!
</script>

<template>
  <v-checkbox-btn
    :id="list.checkboxId(item)"
    :model-value="list.isSelected(item)"
    @update:model-value="list.selection().set(item, $event === true)"
  />
</template>
