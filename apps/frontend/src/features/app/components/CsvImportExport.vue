<script setup lang="ts">
import { useTemplateRef } from 'vue'
import { BButton } from 'bootstrap-vue-next'
import { FontAwesomeIcon } from '@fortawesome/vue-fontawesome'
import { faDownload, faUpload } from '@fortawesome/free-solid-svg-icons'
import ActionError from '@/features/settings/components/common/ActionError.vue'
import type { ActionSlice } from '@/store/slices'

/**
 * Import and export of a list as CSV, in the `tools` slot of its `TableToolbar`:
 * icons only, their names as hints, like Refresh. Import reads the
 * chosen file and hands its text to `importer`. Their errors take a line of
 * their own at the bottom of the bar (`order-last w-100` in its flex row), only
 * while there is one.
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
  <BButton
    variant="outline-secondary"
    size="sm"
    :disabled="importer.busy"
    :aria-label="$t('app.csv.import')"
    :title="$t('app.csv.import')"
    @click="file?.click()"
  >
    <FontAwesomeIcon
      :icon="faUpload"
      aria-hidden="true"
    />
  </BButton>
  <input
    ref="file"
    type="file"
    accept=".csv,text/csv"
    class="d-none"
    :aria-label="$t('app.csv.import')"
    @change="read"
  />
  <BButton
    variant="outline-secondary"
    size="sm"
    :disabled="exporter.busy || noExport"
    :aria-label="$t('app.csv.export')"
    :title="$t('app.csv.export')"
    @click="exporter.run()"
  >
    <FontAwesomeIcon
      :icon="faDownload"
      aria-hidden="true"
    />
  </BButton>
  <div
    v-show="importer.error || exporter.error"
    class="order-last w-100"
  >
    <ActionError :action="importer" />
    <ActionError :action="exporter" />
  </div>
</template>
