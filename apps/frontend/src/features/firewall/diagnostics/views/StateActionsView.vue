<script setup lang="ts">
import ActionError from '@/features/app/components/ActionError.vue'
import ConfirmingButton from '@/features/app/components/ConfirmingButton.vue'
import SettingsCard from '@/features/app/components/SettingsCard.vue'
import TabPage from '@/features/app/components/TabPage.vue'
import { useStatesStore } from '../stores/states'

/** Upstream's Actions tab of States: empties the state table, or the source tracking table. */
const { flushStates, flushSources } = useStatesStore()
</script>

<template>
  <TabPage>
    <v-form-column class="default-form-width">
      <SettingsCard
        :title="$t('firewall.diagnostics.states.actions.states.title')"
        :description="$t('firewall.diagnostics.states.actions.states.description')"
        danger
      >
        <template #notice><ActionError :action="flushStates" /></template>
        <template #actions>
          <ConfirmingButton
            color="error"
            variant="outlined"
            :title="$t('firewall.diagnostics.states.actions.states.title')"
            :message="$t('firewall.diagnostics.states.actions.states.confirm')"
            :confirm-label="$t('firewall.diagnostics.states.actions.reset')"
            :loading="flushStates.busy"
            @confirm="flushStates.run()"
          >
            {{ $t('firewall.diagnostics.states.actions.states.title') }}
          </ConfirmingButton>
        </template>
      </SettingsCard>
      <SettingsCard
        :title="$t('firewall.diagnostics.states.actions.sources.title')"
        :description="$t('firewall.diagnostics.states.actions.sources.description')"
        danger
      >
        <template #notice><ActionError :action="flushSources" /></template>
        <template #actions>
          <ConfirmingButton
            color="error"
            variant="outlined"
            :title="$t('firewall.diagnostics.states.actions.sources.title')"
            :message="$t('firewall.diagnostics.states.actions.sources.confirm')"
            :confirm-label="$t('firewall.diagnostics.states.actions.reset')"
            :loading="flushSources.busy"
            @confirm="flushSources.run()"
          >
            {{ $t('firewall.diagnostics.states.actions.sources.title') }}
          </ConfirmingButton>
        </template>
      </SettingsCard>
    </v-form-column>
  </TabPage>
</template>
