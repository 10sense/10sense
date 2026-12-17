<script setup lang="ts">
/** The buttons of the health graphs tab: export the report shown, as CSV. */
import { useHealthGraphStore } from '../stores/healthGraph'

const store = useHealthGraphStore()
</script>

<template>
  <v-btn
    color="primary"
    variant="outlined"
    size="small"
    :disabled="!store.subject || store.exportCsv.busy"
    :loading="store.exportCsv.busy"
    @click="store.exportCsv.run(store.category, store.subject, store.detail)"
  >
    {{ $t('reporting.health.export.label') }}
  </v-btn>
</template>
