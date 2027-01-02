<script setup lang="ts">
import { mdiBell, mdiBellOutline } from '@mdi/js'
import { ruleName, type Rule } from './ruleListSlices'

/** Turns a rule's logging on or off; a generated rule's only shows. */
defineProps<{ rule: Rule; disabled?: boolean }>()
const emit = defineEmits<{ toggle: [log: boolean] }>()
</script>

<template>
  <v-btn
    :icon="rule.log ? mdiBell : mdiBellOutline"
    :color="rule.log ? 'primary' : undefined"
    variant="text"
    size="small"
    :disabled="rule.automatic || disabled"
    :aria-pressed="rule.log ? 'true' : 'false'"
    :aria-label="$t('firewall.rule_list.log', { name: ruleName(rule) })"
    @click="emit('toggle', !rule.log)"
  />
</template>
