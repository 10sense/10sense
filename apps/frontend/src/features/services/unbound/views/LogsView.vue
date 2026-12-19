<script setup lang="ts">
import LogViewer from '@/features/app/components/log/LogViewer.vue'
import TabPage from '@/features/app/components/TabPage.vue'

/** Unbound's log file (upstream's Log File, core/resolver). */
</script>

<template>
  <TabPage>
    <LogViewer service="resolver" />
  </TabPage>
</template>
