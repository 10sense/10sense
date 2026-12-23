<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useTranslation } from 'i18next-vue'
import ActionError from '@/features/app/components/ActionError.vue'
import ConfirmingButton from '@/features/app/components/ConfirmingButton.vue'
import ResultDialog from '@/features/app/components/ResultDialog.vue'
import SettingsCard from '@/features/app/components/SettingsCard.vue'
import StateNotice from '@/features/app/components/StateNotice.vue'
import TabPage from '@/features/app/components/TabPage.vue'
import { useActionError } from '@/features/app/composables/useActionError'
import { useMessage } from '@/lib/useMessage'
import { settingsPaths } from '@/features/settings/paths'
import type { MigrationKind } from '../migration'
import { useMigrationStore } from '../stores/migration'
import { firewallPaths } from '../../paths'
import { mdiAlert, mdiArrowRight, mdiCog, mdiDownload } from '@mdi/js'

/**
 * Upstream's Migration assistant, one kind of legacy rules a tab: the steps
 * that move them to their new page (Rules, Source NAT), numbered as
 * upstream's. Its CSV is exported here and imported there; the removal of the
 * legacy rules then goes to the new page.
 */
const props = defineProps<{ kind: MigrationKind }>()
const store = useMigrationStore()
const { t } = useTranslation()
const { render } = useMessage()

const slices = computed(() => store.kinds[props.kind])
const count = computed(() => slices.value.count)
/** Where the rules go, and their CSV is imported. */
const target = computed(() =>
  props.kind === 'rules' ? firewallPaths.rules : firewallPaths.natSourceNat
)

// A tab counts its rules again when shown: the nav's count may be old.
watch(
  () => props.kind,
  (kind) => void store.kinds[kind].count.load(),
  { immediate: true }
)

type Step = 'backup' | 'lockout' | 'export' | 'import' | 'remove'
/** Upstream's steps; the anti-lockout one is for the firewall rules only. */
const steps = computed((): Step[] =>
  props.kind === 'rules'
    ? ['backup', 'lockout', 'export', 'import', 'remove']
    : ['backup', 'export', 'import', 'remove']
)
const stepText = (step: Step) =>
  step === 'backup' || step === 'lockout'
    ? t(`firewall.migration.steps.${step}`)
    : t(`firewall.migration.${props.kind}.steps.${step}`)

/** The outcome of the removal, told in a dialog until closed. */
const outcome = ref<'success' | 'error' | null>(null)
const { error: removalError } = useActionError(() => slices.value.remove)
const outcomeOpen = computed({
  get: () => outcome.value !== null,
  set: (open) => {
    if (!open) outcome.value = null
  },
})

async function remove() {
  outcome.value = (await slices.value.remove.run()) ? 'success' : 'error'
}
</script>

<template>
  <TabPage
    :error="count.error"
    :retry="() => count.load()"
  >
    <v-form-column class="default-form-width">
      <StateNotice
        v-if="count.data === null && count.loading"
        state="loading"
      />
      <StateNotice
        v-else-if="count.data === 0"
        state="empty"
        :message="t(`firewall.migration.${kind}.empty`)"
      >
        <template #actions>
          <v-btn
            variant="tonal"
            :to="target"
          >
            {{ t(`firewall.migration.${kind}.open`) }}
          </v-btn>
        </template>
      </StateNotice>
      <SettingsCard
        v-else-if="count.data !== null"
        :title="t(`firewall.migration.${kind}.heading`)"
        :description="t(`firewall.migration.${kind}.intro`)"
      >
        <template #notice>
          <ActionError :action="slices.exportCsv" />
          <ActionError :action="slices.remove" />
        </template>
        <template #info>
          <!-- A list of steps; its items render divs whatever their tag, so the roles say so. -->
          <v-timeline
            role="list"
            side="end"
            align="start"
            truncate-line="both"
            dot-color="primary"
            size="small"
            fill-dot
            class="py-5"
            :aria-label="t('firewall.migration.steps.label')"
          >
            <v-timeline-item
              v-for="(step, index) in steps"
              :key="step"
              role="listitem"
            >
              <template #icon>
                <span aria-hidden="true">{{ index + 1 }}</span>
              </template>
              <div class="text-body-large text-medium-emphasis">{{ stepText(step) }}</div>
              <div class="d-flex flex-wrap ga-2 mt-2">
                <template v-if="step === 'backup'">
                  <v-btn
                    variant="tonal"
                    :prepend-icon="mdiCog"
                    :to="settingsPaths.backupSnapshots"
                  >
                    {{ t('firewall.migration.steps.snapshots') }}
                  </v-btn>
                  <v-btn
                    variant="tonal"
                    :prepend-icon="mdiCog"
                    :to="settingsPaths.backupHistory"
                  >
                    {{ t('firewall.migration.steps.history') }}
                  </v-btn>
                </template>
                <v-btn
                  v-else-if="step === 'lockout'"
                  variant="tonal"
                  :prepend-icon="mdiCog"
                  :to="firewallPaths.settingsAdvanced"
                >
                  {{ t('firewall.migration.steps.advanced') }}
                </v-btn>
                <v-btn
                  v-else-if="step === 'export'"
                  variant="tonal"
                  :prepend-icon="mdiDownload"
                  :loading="slices.exportCsv.busy"
                  @click="slices.exportCsv.run()"
                >
                  {{ t('firewall.migration.steps.export', { count: count.data }) }}
                </v-btn>
                <v-btn
                  v-else-if="step === 'import'"
                  variant="tonal"
                  :prepend-icon="mdiArrowRight"
                  :to="target"
                >
                  {{ t(`firewall.migration.${kind}.open`) }}
                </v-btn>
                <ConfirmingButton
                  v-else
                  color="error"
                  :prepend-icon="mdiAlert"
                  variant="tonal"
                  :title="t(`firewall.migration.${kind}.remove.title`)"
                  :message="t(`firewall.migration.${kind}.remove.message`)"
                  :confirm-label="t('firewall.migration.remove')"
                  :loading="slices.remove.busy"
                  @confirm="remove()"
                >
                  {{ t(`firewall.migration.${kind}.remove.title`) }}
                </ConfirmingButton>
              </div>
            </v-timeline-item>
          </v-timeline>
        </template>
      </SettingsCard>
    </v-form-column>
    <ResultDialog
      v-model="outcomeOpen"
      :color="outcome === 'success' ? 'success' : 'error'"
      :title="t(`firewall.migration.outcome.${outcome === 'success' ? 'removed' : 'failed'}`)"
    >
      <template v-if="outcome === 'success'">{{
        t(`firewall.migration.${kind}.removed`)
      }}</template>
      <template v-else-if="removalError">{{ render(removalError) }}</template>
      <template
        v-if="outcome === 'success'"
        #action
      >
        <v-btn
          variant="plain"
          :to="target"
          @click="outcomeOpen = false"
        >
          {{ t(`firewall.migration.${kind}.open`) }}
        </v-btn>
      </template>
    </ResultDialog>
  </TabPage>
</template>
