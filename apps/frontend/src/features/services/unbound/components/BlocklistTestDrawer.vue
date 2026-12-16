<script setup lang="ts">
import { computed } from 'vue'
import DetailDrawer from '@/features/app/components/DetailDrawer.vue'
import DrawerFooter from '@/features/app/components/DrawerFooter.vue'
import { servicesPaths } from '../../paths'
import { useUnboundBlocklistsStore } from '../stores/blocklists'
import BlocklistTester from './BlocklistTester.vue'

/**
 * The blocklist tester, over the blocklists. The firewall tests against what
 * applying wrote, so without an enabled blocklist there is nothing to test.
 */
const { list } = useUnboundBlocklistsStore()
const empty = computed(() => !list.rows.some((row) => row.enabled))
</script>

<template>
  <DetailDrawer
    :loading="list.loading && list.rows.length === 0"
    :title="$t('services.unbound.tester.sections.tester')"
    :close-to="servicesPaths.unboundBlocklists"
  >
    <BlocklistTester :empty="empty" />
    <template #footer="{ close }"><DrawerFooter @close="close" /></template>
  </DetailDrawer>
</template>
