<script setup lang="ts">
import { computed } from 'vue'
import { firewallPaths } from '../../paths'
import { useFieldColumns } from '../columns'
import ShaperList from '../components/ShaperList.vue'
import { useShaperStore } from '../stores/shaper'

/**
 * Upstream's Shaper › Rules: by sequence, in upstream's columns
 * (dialogRule.xml); an inverted source or destination shows as `! value`.
 */
const { rules } = useShaperStore()
const column = useFieldColumns('rules')
const columns = computed(() => [
  column('sequence'),
  column('interface'),
  column('interface2', { hidden: true }),
  column('proto'),
  column('iplen', { hidden: true }),
  column('source', { not: 'source_not' }),
  column('src_port', { hidden: true }),
  column('destination', { not: 'destination_not' }),
  column('dst_port', { hidden: true }),
  column('dscp', { hidden: true }),
  column('direction', { hidden: true }),
  column('target'),
])
</script>

<template>
  <ShaperList
    kind="rules"
    :records="rules"
    :columns="columns"
    :list-path="firewallPaths.shaperRules"
    number-key="sequence"
  />
</template>
