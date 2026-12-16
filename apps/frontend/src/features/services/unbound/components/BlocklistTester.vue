<script setup lang="ts">
import { severityColor } from '@/features/app/components/table/status'
import { computed, ref } from 'vue'
import TagSelectField from '@/features/app/components/form/TagSelectField.vue'
import TextField from '@/features/app/components/form/TextField.vue'
import ListTable from '@/features/app/components/table/ListTable.vue'
import { useFieldText } from '@/features/app/composables/useFieldText'
import Notice from '@/features/app/components/Notice.vue'
import SettingsCard from '@/features/app/components/SettingsCard.vue'
import { formatList } from '@/lib/format'
import LoadErrorAlert from '@/features/app/components/LoadErrorAlert.vue'
import { useMessage } from '@/lib/useMessage'
import { useUnboundTesterStore, type BlocklistTest } from '../stores/tester'

/**
 * What the blocklists do with some domains, for a client (upstream's
 * dnsblTester.xml). Without blocklists there is nothing to test: it says so
 * instead of showing the fields.
 */
const props = defineProps<{ empty: boolean }>()
const { results } = useUnboundTesterStore()
const { render } = useMessage()
const refused = computed(() => results.data?.refused === true)
const rows = computed(() => (results.data && !results.data.refused ? results.data.rows : []))
const text = useFieldText('services.unbound.tester')

const domains = ref<string[]>([])
const source = ref('')
/** Results show from the first test on. */
const tested = ref(results.data !== null)

async function test() {
  if (props.empty || domains.value.length === 0 || results.loading) return
  tested.value = true
  await results.load(domains.value, source.value.trim())
}

/** Upstream's action names, which it does not translate. */
function actionVariant(row: BlocklistTest) {
  if (row.action === 'Block' || row.action === 'Drop') return 'danger'
  return row.action === 'Pass' ? 'success' : 'secondary'
}
</script>

<template>
  <div>
    <v-form
      class="form-width"
      @submit.prevent="test"
    >
      <SettingsCard :title="$t('services.unbound.tester.sections.tester')">
        <Notice
          v-if="empty"
          class="mb-0"
        >
          {{ $t('services.unbound.tester.no_blocklists') }}
        </Notice>
        <template v-else>
          <TagSelectField
            id="unbound-tester-domains"
            v-model="domains"
            :label="text.label('domains')"
            :help="text.help('domains')"
          />
          <TextField
            id="unbound-tester-source"
            v-model="source"
            :label="text.label('source')"
            :help="text.help('source')"
          />
          <div class="d-flex justify-end">
            <v-btn
              type="submit"
              color="primary"
              variant="flat"
              :loading="results.loading"
              :disabled="domains.length === 0"
            >
              {{ $t('services.unbound.tester.test') }}
            </v-btn>
          </div>
        </template>
      </SettingsCard>
    </v-form>
    <template v-if="tested && !empty">
      <!-- The page shows the tester only once the firewall can test; should it refuse all the same, the test failed. -->
      <LoadErrorAlert
        v-if="results.error || (refused && !results.loading)"
        :message="results.error ? render(results.error) : $t('services.unbound.tester.errors.test')"
        @retry="test"
      />
      <ListTable
        v-else
        :caption="$t('services.unbound.tester.caption')"
        :rows="rows"
        :row-key="(row) => row.domain"
        :loading="results.loading"
        :empty-text="$t('services.unbound.tester.empty')"
      >
        <template #header>
          <th scope="col">{{ $t('services.unbound.tester.columns.domain') }}</th>
          <th scope="col">{{ $t('services.unbound.tester.columns.status') }}</th>
          <th scope="col">{{ $t('services.unbound.tester.columns.action') }}</th>
          <th scope="col">{{ $t('services.unbound.tester.columns.blocklist') }}</th>
          <th scope="col">{{ $t('services.unbound.tester.columns.description') }}</th>
          <th scope="col">{{ $t('services.unbound.tester.columns.source_nets') }}</th>
          <th scope="col">{{ $t('services.unbound.tester.columns.address') }}</th>
          <th scope="col">{{ $t('services.unbound.tester.columns.rcode') }}</th>
        </template>
        <template #row="{ row }">
          <th
            scope="row"
            class="font-weight-regular text-break"
          >
            {{ row.domain }}
          </th>
          <td>{{ row.status || '–' }}</td>
          <td>
            <v-status-chip
              v-if="row.action"
              :color="severityColor(actionVariant(row))"
              >{{ row.action }}</v-status-chip
            >
            <template v-else>–</template>
          </td>
          <td>{{ row.blocklist || '–' }}</td>
          <td>{{ row.description || '–' }}</td>
          <td>{{ formatList(row.sourceNets) || '–' }}</td>
          <td>{{ row.address || '–' }}</td>
          <td>{{ row.rcode || '–' }}</td>
        </template>
      </ListTable>
    </template>
  </div>
</template>

<style scoped>
.form-width {
  max-width: 40rem;
}
</style>
