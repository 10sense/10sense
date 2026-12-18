<script setup lang="ts">
import { useTemplateRef } from 'vue'
import type { ActionSlice } from '@/store/slices'
import { mdiDownload, mdiUpload } from '@mdi/js'

/**
 * Import and export of a list as CSV, in the `tools` slot of its `TableToolbar`:
 * icons only, their names as tooltips, like Refresh. Import reads the
 * chosen file and hands its text to `importer`. Their failures are toasts: no
 * `ActionError` is attached, so the slices notify them.
 */
const props = defineProps<{
  importer: ActionSlice<[csv: string]>
  exporter: ActionSlice<[]>
  /** Nothing to export, e.g. an empty list. */
  noExport?: boolean
}>()

const file = useTemplateRef<HTMLInputElement>('file')

async function read(event: Event) {
  const input = event.target as HTMLInputElement
  const chosen = input.files?.[0]
  // The same file again must fire `change` again.
  input.value = ''
  if (chosen) await props.importer.run(await chosen.text())
}
</script>

<template>
  <v-tooltip
    :text="$t('app.csv.import')"
    location="top"
  >
    <template #activator="{ props: activator }">
      <v-icon-button
        v-bind="activator"
        :disabled="importer.busy"
        :aria-label="$t('app.csv.import')"
        @click="file?.click()"
        :icon="mdiUpload"
      />
    </template>
  </v-tooltip>
  <input
    ref="file"
    type="file"
    accept=".csv,text/csv"
    class="d-none"
    :aria-label="$t('app.csv.import')"
    @change="read"
  />
  <v-tooltip
    :text="$t('app.csv.export')"
    location="top"
  >
    <template #activator="{ props: activator }">
      <v-icon-button
        v-bind="activator"
        :disabled="exporter.busy || noExport"
        :aria-label="$t('app.csv.export')"
        @click="exporter.run()"
        :icon="mdiDownload"
      />
    </template>
  </v-tooltip>
</template>
