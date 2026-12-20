<script setup lang="ts">
import { computed } from 'vue'
import { firewallPaths } from '../../paths'
import { useFieldColumns } from '../columns'
import ShaperList from '../components/ShaperList.vue'
import { useShaperStore } from '../stores/shaper'

/** Upstream's Shaper › Pipes: by number, in upstream's columns (dialogPipe.xml). */
const { pipes } = useShaperStore()
const column = useFieldColumns('pipes')
const columns = computed(() => [
  column('bandwidth'),
  column('bandwidthMetric'),
  column('queue', { hidden: true }),
  column('mask'),
  column('buckets', { hidden: true }),
  column('scheduler', { hidden: true }),
  column('codel_enable', { hidden: true, flag: true }),
  column('codel_target', { hidden: true }),
  column('codel_interval', { hidden: true }),
  column('codel_ecn_enable', { hidden: true, flag: true }),
  column('fqcodel_quantum', { hidden: true }),
  column('fqcodel_limit', { hidden: true }),
  column('fqcodel_flows', { hidden: true }),
  column('pie_enable', { hidden: true, flag: true }),
  column('delay', { hidden: true }),
])
</script>

<template>
  <ShaperList
    kind="pipes"
    :records="pipes"
    :columns="columns"
    :list-path="firewallPaths.shaperPipes"
    number-key="number"
  />
</template>
