<script setup lang="ts">
import { ruleName, type Rule } from './ruleListSlices'

/** Turns a rule on or off; a generated rule's only shows. */
defineProps<{ rule: Rule; disabled?: boolean }>()
const emit = defineEmits<{ toggle: [enabled: boolean] }>()
</script>

<template>
  <v-switch
    :model-value="rule.enabled"
    :disabled="rule.automatic || disabled"
    :aria-label="$t('firewall.rule_list.toggle', { name: ruleName(rule) })"
    @update:model-value="emit('toggle', $event === true)"
  />
</template>
