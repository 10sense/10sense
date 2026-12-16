<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { BLink } from 'bootstrap-vue-next'
import CopyableLabel from '@/features/app/components/CopyableLabel.vue'
import DetailDrawer from '@/features/app/components/DetailDrawer.vue'
import RelativeTime from '@/features/app/components/RelativeTime.vue'
import CheckField from '@/features/app/components/form/CheckField.vue'
import { useCloseAfter } from '@/features/app/composables/useCloseAfter'
import ActionError from '@/features/app/components/ActionError.vue'
import DrawerFooter from '@/features/app/components/DrawerFooter.vue'
import StateNotice from '@/features/app/components/StateNotice.vue'
import { formatDateTime } from '@/lib/format'
import { servicesPaths } from '../../paths'
import { useIdsRulesetsStore } from '../stores/rulesets'

/** A ruleset (dialogRuleset.xml): where it comes from, and turning it on or off. */
const props = defineProps<{ id: string }>()
const store = useIdsRulesetsStore()
const closeAfter = useCloseAfter(servicesPaths.idsRulesets)

const ruleset = computed(() => store.list.rows.find(({ id }) => id === props.id))
const enabled = ref(false)
watch(
  () => ruleset.value?.enabled,
  (value) => (enabled.value = value ?? false),
  { immediate: true }
)

function save() {
  const row = ruleset.value
  if (!row) return
  if (enabled.value === row.enabled) {
    void closeAfter(async () => true)
    return
  }
  void closeAfter(() => store.toggle.run(row.id, enabled.value, row.description))
}
</script>

<template>
  <DetailDrawer
    :loading="!ruleset && store.list.empty === null && !store.list.error"
    :title="$t('services.intrusion_detection.rulesets.title_one')"
    :close-to="servicesPaths.idsRulesets"
  >
    <form
      v-if="ruleset"
      id="ids-ruleset-form"
      novalidate
      @submit.prevent="save"
    >
      <section class="border rounded pa-4 mb-3">
        <h2 class="text-title-large font-weight-semibold text-break mb-3">
          {{ ruleset.description }}
        </h2>
        <dl class="facts">
          <div class="wide">
            <dt class="text-body-small font-weight-regular text-medium-emphasis">
              {{ $t('services.intrusion_detection.rulesets.fields.filename.label') }}
            </dt>
            <dd class="mb-0 text-break">
              <CopyableLabel>{{ ruleset.id }}</CopyableLabel>
            </dd>
          </div>
          <div class="wide">
            <dt class="text-body-small font-weight-regular text-medium-emphasis">
              {{ $t('services.intrusion_detection.rulesets.fields.documentation_url.label') }}
            </dt>
            <dd class="mb-0 text-break">
              <BLink
                v-if="ruleset.url"
                :href="ruleset.url"
                target="_blank"
                rel="noopener noreferrer"
                >{{ ruleset.url }}</BLink
              >
              <span
                v-else
                class="text-disabled"
                >–</span
              >
            </dd>
          </div>
          <div>
            <dt class="text-body-small font-weight-regular text-medium-emphasis">
              {{ $t('services.intrusion_detection.rulesets.columns.updated') }}
            </dt>
            <dd class="mb-0">
              <CopyableLabel
                v-if="ruleset.updated"
                :content="formatDateTime(ruleset.updated)"
                ><RelativeTime :time="ruleset.updated"
              /></CopyableLabel>
              <template v-else>{{
                $t('services.intrusion_detection.rulesets.not_installed')
              }}</template>
            </dd>
          </div>
        </dl>
        <CheckField
          id="ids-ruleset-enabled"
          v-model="enabled"
          :label="$t('services.intrusion_detection.rulesets.fields.enabled.label')"
          :help="$t('services.intrusion_detection.rulesets.fields.enabled.help')"
        />
      </section>
      <ActionError :action="store.toggle" />
    </form>
    <StateNotice
      v-else-if="store.list.empty !== null"
      state="empty"
      :message="$t('services.intrusion_detection.rulesets.gone')"
    />
    <template #footer="{ close }">
      <DrawerFooter
        :form-id="ruleset ? 'ids-ruleset-form' : undefined"
        :saving="store.toggle.busy"
        @close="close"
      />
    </template>
  </DetailDrawer>
</template>

<style scoped>
.facts {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 0.75rem 1rem;
}

.facts .wide {
  grid-column: 1 / -1;
}
</style>
