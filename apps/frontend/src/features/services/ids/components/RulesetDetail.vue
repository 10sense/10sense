<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import CopyableLabel from '@/features/app/components/CopyableLabel.vue'
import RouteDrawer from '@/features/app/components/RouteDrawer.vue'
import RelativeTime from '@/features/app/components/RelativeTime.vue'
import CheckField from '@/features/app/components/form/CheckField.vue'
import { useCloseAfter } from '@/features/app/composables/useCloseAfter'
import { useFormChecks } from '@/features/app/composables/useFormChecks'
import ActionError from '@/features/app/components/ActionError.vue'
import DrawerFooter from '@/features/app/components/DrawerFooter.vue'
import DeniedNotice from '@/features/app/components/DeniedNotice.vue'
import StateNotice from '@/features/app/components/StateNotice.vue'
import { formatDateTime } from '@/lib/format'
import { servicesPaths } from '../../paths'
import { useIdsRulesetsStore } from '../stores/rulesets'
import FactItem from '@/features/app/components/facts/FactItem.vue'
import FactList from '@/features/app/components/facts/FactList.vue'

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
// Provides `dirty` to the drawer.
const { dirty } = useFormChecks({
  values: computed(() => (ruleset.value ? { enabled: enabled.value } : null)),
  saved: () => ruleset.value && { enabled: ruleset.value.enabled },
  validator: null,
  verify: () => undefined,
  validations: ref({}),
})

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
  <RouteDrawer
    :loading="!ruleset && !store.list.loaded && !store.list.error"
    :title="$t('services.intrusion_detection.rulesets.title_one')"
    :close-to="servicesPaths.idsRulesets"
    :saving="store.toggle.busy"
  >
    <!-- Any other failed load is the page's to report. -->
    <DeniedNotice v-if="store.list.denied" />
    <form
      v-else-if="ruleset"
      id="ids-ruleset-form"
      novalidate
      @submit.prevent="save"
    >
      <section class="border rounded pa-4 mb-3">
        <h2 class="text-title-large font-weight-semibold text-break mb-3">
          {{ ruleset.description }}
        </h2>
        <FactList>
          <FactItem
            :label="$t('services.intrusion_detection.rulesets.fields.filename.label')"
            wide
          >
            <CopyableLabel>{{ ruleset.id }}</CopyableLabel>
          </FactItem>
          <FactItem
            :label="$t('services.intrusion_detection.rulesets.fields.documentation_url.label')"
            wide
          >
            <a
              v-if="ruleset.url"
              :href="ruleset.url"
              target="_blank"
              rel="noopener noreferrer"
              >{{ ruleset.url }}</a
            >
            <span
              v-else
              class="text-disabled"
              >–</span
            >
          </FactItem>
          <FactItem :label="$t('services.intrusion_detection.rulesets.columns.updated')">
            <CopyableLabel
              v-if="ruleset.updated"
              :content="formatDateTime(ruleset.updated)"
              ><RelativeTime :time="ruleset.updated"
            /></CopyableLabel>
            <template v-else>{{
              $t('services.intrusion_detection.rulesets.not_installed')
            }}</template>
          </FactItem>
        </FactList>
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
      v-else-if="store.list.loaded && !store.list.error"
      state="empty"
      :message="$t('services.intrusion_detection.rulesets.gone')"
    />
    <template #footer="{ cancel }">
      <DrawerFooter
        :form-id="ruleset ? 'ids-ruleset-form' : undefined"
        :saving="store.toggle.busy"
        :clean="!dirty"
        @close="cancel"
      />
    </template>
  </RouteDrawer>
</template>
