<script setup lang="ts">
import { toRefs } from 'vue'
import ToolForm from '@/features/app/components/ToolForm.vue'
import ModelFields from '@/features/app/components/form/ModelFields.vue'
import { useToolForm } from '../composables/useToolForm'
import ToolPage from '../components/ToolPage.vue'
import DnsResult from '../components/DnsResult.vue'
import { dnsFields } from '../fields'
import { useToolsStore } from '../stores/toolsStore'

/** `embedded`: shown inside another page, which has the heading. */
defineProps<{ embedded?: boolean }>()

const dns = useToolsStore().dns
const { options, loadError, running, result, error } = toRefs(dns)

void dns.open()
// The form the shown result came from wins over the defaults, so a result and
// its inputs stay together. Seeded once; later visits keep the draft.
const { draft, errors, rejected, required, valid, invalid, update, submit } = useToolForm(
  dns,
  (form) => dns.run(form)
)
</script>

<template>
  <ToolPage
    :title="$t('tools.dns.title')"
    :embedded="embedded"
    :errors="[loadError]"
  >
    <ToolForm
      v-if="draft"
      :submit-label="$t('tools.dns.start')"
      :busy-label="$t('tools.dns.starting')"
      :busy="running"
      :error="error"
      :errors="rejected"
      :invalid="invalid"
      @submit="submit"
    >
      <ModelFields
        :fields="dnsFields"
        :values="draft"
        :options="options"
        :errors="errors"
        :required="required"
        :valid="valid"
        id-prefix="dns"
        text-base="tools.dns"
        @update="update"
      />
    </ToolForm>
    <DnsResult
      :running="running"
      :result="result"
    />
  </ToolPage>
</template>
