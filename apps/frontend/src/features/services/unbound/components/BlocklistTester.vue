<script setup lang="ts">
import TagSelectField from '@/features/app/components/form/TagSelectField.vue'
import TextField from '@/features/app/components/form/TextField.vue'
import { useFieldText } from '@/features/app/composables/useFieldText'
import Notice from '@/features/app/components/Notice.vue'
import SettingsCard from '@/features/app/components/SettingsCard.vue'
import LoadErrorAlert from '@/features/app/components/LoadErrorAlert.vue'
import { useMessage } from '@/lib/useMessage'
import BlocklistTesterResults from './BlocklistTesterResults.vue'
import { useUnboundTesterStore } from '../stores/tester'
import { computed, onMounted, ref } from 'vue'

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
/** The page shows the tester only once the firewall can test; should it refuse all the same, the test failed. */
const failed = computed(() => !!results.error || (refused.value && !results.loading))
const text = useFieldText('services.unbound.tester')

const domains = ref<string[]>([])
const source = ref('')
/** Results show from the first test on; each opening starts without any. */
const tested = ref(false)
onMounted(() => results.clear())

async function test() {
  if (props.empty || domains.value.length === 0 || results.loading) return
  tested.value = true
  await results.load(domains.value, source.value.trim())
}
</script>

<template>
  <div>
    <v-form @submit.prevent="test">
      <!-- The drawer's title names the tester; the card's heading is for screen readers. -->
      <SettingsCard
        :title="$t('services.unbound.tester.sections.tester')"
        title-hidden
      >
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
      <LoadErrorAlert
        v-if="failed"
        :message="results.error ? render(results.error) : $t('services.unbound.tester.errors.test')"
        @retry="test"
      />
      <BlocklistTesterResults
        v-else
        :rows="rows"
        :loading="results.loading"
      />
    </template>
  </div>
</template>
