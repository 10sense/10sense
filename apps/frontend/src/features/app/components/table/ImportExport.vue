<script setup lang="ts">
import { computed, useTemplateRef } from 'vue'
import { useTranslation } from 'i18next-vue'
import type { ActionSlice } from '@/store/slices'
import { mdiDownload, mdiUpload } from '@mdi/js'
import DisabledHint from '@/features/app/components/DisabledHint.vue'

/**
 * Import and export of a list as a file (CSV by default), in the `tools` slot
 * of its `TableToolbar`: icons only, their names as tooltips, like Refresh.
 * Import reads the chosen file and hands its text to `importer`. Their
 * failures are toasts: no `ActionError` shows them.
 */
const props = withDefaults(
  defineProps<{
    importer: ActionSlice<[text: string]>
    exporter: ActionSlice<[]>
    /** Nothing to export, e.g. an empty list. */
    noExport?: boolean
    /** Neither can be used for now. */
    unavailable?: boolean
    /** Why they are unavailable. */
    hint?: string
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
  <DisabledHint :hint="unavailable ? hint : undefined">
    <v-tooltip
      :text="importLabel"
      location="top"
    >
      <template #activator="{ props: activator }">
        <v-icon-button
          v-bind="activator"
          :disabled="importer.busy || unavailable"
          :aria-label="importLabel"
          @click="file?.click()"
          :icon="mdiUpload"
        />
      </template>
    </v-tooltip>
  </DisabledHint>
  <input
    ref="file"
    type="file"
    :accept="accept"
    class="d-none"
    :aria-label="importLabel"
    @change="read"
  />
  <DisabledHint :hint="unavailable ? hint : undefined">
    <v-tooltip
      :text="exportLabel"
      location="top"
    >
      <template #activator="{ props: activator }">
        <v-icon-button
          v-bind="activator"
          :disabled="exporter.busy || noExport || unavailable"
          :aria-label="exportLabel"
          @click="exporter.run()"
          :icon="mdiDownload"
        />
      </template>
    </v-tooltip>
  </DisabledHint>
</template>
