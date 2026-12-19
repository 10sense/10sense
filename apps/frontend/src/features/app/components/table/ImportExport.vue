<script setup lang="ts">
import { computed, useTemplateRef } from 'vue'
import { useTranslation } from 'i18next-vue'
import type { ActionSlice } from '@/store/slices'
import { mdiDownload, mdiUpload } from '@mdi/js'

/**
 * Import and export of a list as a file (CSV by default), in the `tools` slot
 * of its `TableToolbar`: icons only, their names as tooltips, like Refresh.
 * Import reads the chosen file and hands its text to `importer`. Their
 * failures are toasts: no `ActionError` is attached, so the slices notify them.
 */
const props = withDefaults(
  defineProps<{
    importer: ActionSlice<[text: string]>
    exporter: ActionSlice<[]>
    /** Nothing to export, e.g. an empty list. */
    noExport?: boolean
    format?: 'csv' | 'json'
  }>(),
  { format: 'csv' }
)

const { t } = useTranslation()
const formats = {
  csv: { accept: '.csv,text/csv', import: 'app.csv.import', export: 'app.csv.export' },
  json: { accept: '.json,application/json', import: 'app.json.import', export: 'app.json.export' },
} as const
const accept = computed(() => formats[props.format].accept)
const importLabel = computed(() => t(formats[props.format].import))
const exportLabel = computed(() => t(formats[props.format].export))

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
    :text="importLabel"
    location="top"
  >
    <template #activator="{ props: activator }">
      <v-icon-button
        v-bind="activator"
        :disabled="importer.busy"
        :aria-label="importLabel"
        @click="file?.click()"
        :icon="mdiUpload"
      />
    </template>
  </v-tooltip>
  <input
    ref="file"
    type="file"
    :accept="accept"
    class="d-none"
    :aria-label="importLabel"
    @change="read"
  />
  <v-tooltip
    :text="exportLabel"
    location="top"
  >
    <template #activator="{ props: activator }">
      <v-icon-button
        v-bind="activator"
        :disabled="exporter.busy || noExport"
        :aria-label="exportLabel"
        @click="exporter.run()"
        :icon="mdiDownload"
      />
    </template>
  </v-tooltip>
</template>
