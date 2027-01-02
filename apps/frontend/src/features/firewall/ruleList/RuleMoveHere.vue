<script setup lang="ts">
import { ruleName, type Rule } from './ruleListSlices'

/** Moves the chosen rules before this one: what dragging does, without a pointer. */
defineProps<{
  rule: Rule
  /** How many are chosen, and the name of the first. */
  chosen: { count: number; name: string }
  disabled?: boolean
}>()
const emit = defineEmits<{ move: [] }>()
</script>

<template>
  <v-btn
    variant="text"
    size="small"
    class="pa-0"
    :disabled="disabled"
    @click="emit('move')"
  >
    {{ $t('firewall.rule_list.move_here')
    }}<span class="d-sr-only">
      {{ $t('firewall.rule_list.move_here_suffix', { ...chosen, before: ruleName(rule) }) }}</span
    >
  </v-btn>
</template>
