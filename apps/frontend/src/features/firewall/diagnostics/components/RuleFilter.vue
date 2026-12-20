<script setup lang="ts">
import { computed, onMounted, useId } from 'vue'
import { useTranslation } from 'i18next-vue'
import OptionSelect from '@/features/app/components/form/OptionSelect.vue'
import { useRuleIdsStore } from '../stores/ruleIds'

/**
 * Upstream's "Select rule": the running rules, by description. A label that
 * no rule runs with (now) stays chosen, by itself.
 */
const rule = defineModel<string>({ required: true })
const { rules } = useRuleIdsStore()
const { t } = useTranslation()
const id = useId()
onMounted(() => void rules.load())

const options = computed(() => {
  const running = (rules.data ?? []).map(({ id, descr }) => ({ value: id, label: descr || id }))
  const unknown =
    rule.value && !running.some(({ value }) => value === rule.value)
      ? [{ value: rule.value, label: rule.value }]
      : []
  return [{ value: '', label: t('firewall.diagnostics.rule_filter.all') }, ...unknown, ...running]
})
</script>

<template>
  <label
    :for="id"
    class="d-sr-only"
    >{{ $t('firewall.diagnostics.rule_filter.label') }}</label
  >
  <OptionSelect
    :id="id"
    v-model="rule"
    :options="options"
    small
  />
</template>
