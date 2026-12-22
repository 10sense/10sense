<script setup lang="ts">
import ActionError from '@/features/app/components/ActionError.vue'
import SettingsCard from '@/features/app/components/SettingsCard.vue'
import TabPage from '@/features/app/components/TabPage.vue'
import { useAliasUpdatesStore } from '../stores/updates'

/** Upstream's Actions tab: downloads the GeoIP ranges and the bogons now. */
const { geoip, bogons } = useAliasUpdatesStore()
</script>

<template>
  <TabPage>
    <v-form-column class="default-form-width">
      <SettingsCard :title="$t('firewall.aliases.actions.geoip')">
        <template #notice><ActionError :action="geoip" /></template>
        <template #actions>
          <v-btn
            color="primary"
            variant="flat"
            :loading="geoip.busy"
            @click="geoip.run()"
          >
            {{ $t('firewall.aliases.actions.update_geoip') }}
          </v-btn>
        </template>
      </SettingsCard>
      <SettingsCard :title="$t('firewall.aliases.actions.bogons')">
        <template #notice><ActionError :action="bogons" /></template>
        <template #actions>
          <v-btn
            color="primary"
            variant="flat"
            :loading="bogons.busy"
            @click="bogons.run()"
          >
            {{ $t('firewall.aliases.actions.update_bogons') }}
          </v-btn>
        </template>
      </SettingsCard>
    </v-form-column>
  </TabPage>
</template>
