<script setup lang="ts">
import { BCard } from 'bootstrap-vue-next'
import { toRefs } from 'vue'
import ToolForm from '@/features/app/components/ToolForm.vue'
import ModelFields from '@/features/app/components/form/ModelFields.vue'
import { useToolForm } from '../composables/useToolForm'
import ToolPage from '../components/ToolPage.vue'
import TraceResult from '../components/TraceResult.vue'
import { traceFields } from '../fields'
import { useToolsStore } from '../stores/toolsStore'

/** `embedded`: shown inside another page, which has the heading. */
defineProps<{ embedded?: boolean }>()

const trace = useToolsStore().trace
const { options, loadError, running, result, error } = toRefs(trace)

void trace.open()
// The form the shown result came from wins over the defaults, so a result and
// its inputs stay together. Seeded once; later visits keep the draft.
const { draft, errors, rejected, required, valid, invalid, update, submit } = useToolForm(
  trace,
  (form) => trace.run(form)
)
</script>

<template>
  <ToolPage
    :title="$t('tools.trace.title')"
    :embedded="embedded"
    :errors="[loadError]"
  >
    <ToolForm
      v-if="draft"
      :submit-label="$t('tools.trace.start')"
      :busy-label="$t('tools.trace.starting')"
      :busy="running"
      :error="error"
      :errors="rejected"
      :invalid="invalid"
      @submit="submit"
    >
      <ModelFields
        :fields="traceFields"
        :values="draft"
        :options="options"
        :errors="errors"
        :required="required"
        :valid="valid"
        id-prefix="trace"
        text-base="tools.trace"
        @update="update"
      />
    </ToolForm>
    <!-- Only once a trace starts: it mounts with "running", so its live region announces the result. -->
    <BCard
      v-if="running || result"
      class="mt-3"
    >
      <TraceResult
        :running="running"
        :result="result"
      />
    </BCard>
  </ToolPage>
</template>
