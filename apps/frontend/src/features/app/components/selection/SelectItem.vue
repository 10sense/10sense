<script setup lang="ts">
import { inject } from 'vue'
import { BFormCheckbox } from 'bootstrap-vue-next'
import { selectionKey } from './context'

/**
 * One item's checkbox in the enclosing `SelectableList`. It has no visible
 * text: the caller labels it with a `<label :for="checkboxId(item)">` around
 * the item's name.
 */
defineProps<{ item: string }>()

const list = inject(selectionKey)!
</script>

<template>
  <BFormCheckbox
    :id="list.checkboxId(item)"
    :model-value="list.isSelected(item)"
    @update:model-value="list.selection().set(item, $event === true)"
  />
</template>
