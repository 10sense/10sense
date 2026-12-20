<script setup lang="ts">
import LogViewer from '@/features/app/components/log/LogViewer.vue'
import TabPage from '@/features/app/components/TabPage.vue'

/** The packet filter's log as lines (upstream's Firewall › Log Files › Plain View, core/filter). */
</script>

<template>
  <TabPage>
    <LogViewer service="filter" />
  </TabPage>
</template>
