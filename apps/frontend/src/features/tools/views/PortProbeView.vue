<script setup lang="ts">
import { toRefs } from 'vue'
import ToolForm from '@/features/app/components/ToolForm.vue'
import SettingsFields from '@/features/app/components/form/SettingsFields.vue'
import { useToolForm } from '../composables/useToolForm'
import ToolPage from '../components/ToolPage.vue'
import ProbeResult from '../components/ProbeResult.vue'
import { probeFields } from '../fields'
import { useToolsStore } from '../stores/toolsStore'

/** `embedded`: shown inside another page, which has the heading. */
defineProps<{ embedded?: boolean }>()

const probe = useToolsStore().probe
const { loadError, running, result, error } = toRefs(probe)

void probe.open()
// The form the shown result came from wins over the defaults, so a result and
// its inputs stay together. Seeded once; later visits keep the draft.
const { draft, rejected, invalid, submit } = useToolForm(
  probe,
  { fields: probeFields, textBase: 'tools.probe', idPrefix: 'probe' },
  (form) => probe.run(form)
)
</script>

<template>
  <ToolPage
    :title="$t('tools.probe.title')"
    :embedded="embedded"
    :errors="[loadError]"
  >
    <ToolForm
      v-if="draft"
      :submit-label="$t('tools.probe.start')"
      :busy-label="$t('tools.probe.starting')"
      :busy="running"
      :error="error"
      :errors="rejected"
      :invalid="invalid"
      @submit="submit"
    >
      <SettingsFields />
    </ToolForm>
    <ProbeResult
      :running="running"
      :result="result"
    />
  </ToolPage>
</template>
