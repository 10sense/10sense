<script setup lang="ts">
import CheckField from '@/features/app/components/form/CheckField.vue'
import AddButton from '@/features/app/components/table/AddButton.vue'
import ListTable from '@/features/app/components/table/ListTable.vue'
import TableContainer from '@/features/app/components/table/TableContainer.vue'
import Notice from '@/features/app/components/Notice.vue'
import SettingsCard from '@/features/app/components/SettingsCard.vue'
import StaticAction from '@/features/app/components/StaticAction.vue'
import TabPage from '@/features/app/components/TabPage.vue'
import { createPath, firewallPaths } from '../../paths'
import { sampleScrubRules } from '../mock'

// Normalization (scrub), laid out as the legacy firewall_scrub.php: the
// general settings with their own Save, then the rules. The core API lacks
// it, so the settings are empty, the list shows sample rows, which open
// nothing, and Add opens the empty form.
</script>

<template>
  <TabPage no-api>
    <v-form-column class="default-form-width">
      <SettingsCard :title="$t('firewall.normalization.sections.general')">
        <CheckField
          id="scrub-interface-disable"
          :model-value="false"
          :label="$t('firewall.normalization.fields.scrub_interface_disable.label')"
          :help="$t('firewall.normalization.fields.scrub_interface_disable.help')"
        />
        <CheckField
          id="scrub-nodf"
          :model-value="false"
          :label="$t('firewall.normalization.fields.scrubnodf.label')"
          :help="$t('firewall.normalization.fields.scrubnodf.help')"
        />
        <CheckField
          id="scrub-rnid"
          :model-value="false"
          :label="$t('firewall.normalization.fields.scrubrnid.label')"
          :help="$t('firewall.normalization.fields.scrubrnid.help')"
        />
        <template #actions>
          <StaticAction>{{ $t('common.save') }}</StaticAction>
        </template>
      </SettingsCard>
    </v-form-column>

    <h2 class="text-title-large mb-2">{{ $t('firewall.normalization.sections.rules') }}</h2>
    <v-form-column>
      <Notice variant="secondary">{{ $t('firewall.settings.sample_rows') }}</Notice>
    </v-form-column>
    <TableContainer :empty="false">
      <template #empty>{{ $t('firewall.normalization.rules.empty') }}</template>
      <ListTable
        :caption="$t('firewall.normalization.rules.caption')"
        :rows="sampleScrubRules"
        :row-key="(rule) => rule.description"
      >
        <template #header>
          <th scope="col">{{ $t('firewall.normalization.rules.columns.interfaces') }}</th>
          <th scope="col">{{ $t('firewall.normalization.rules.columns.source') }}</th>
          <th scope="col">{{ $t('firewall.normalization.rules.columns.destination') }}</th>
          <th scope="col">{{ $t('firewall.normalization.rules.columns.description') }}</th>
        </template>
        <template #row="{ row }">
          <th scope="row">{{ row.interfaces }}</th>
          <td>{{ row.source }}</td>
          <td>{{ row.destination }}</td>
          <td>{{ row.description }}</td>
        </template>
      </ListTable>
      <template #add>
        <AddButton :to="createPath(firewallPaths.settingsNormalization)">
          {{ $t('firewall.normalization.rules.add') }}
        </AddButton>
      </template>
    </TableContainer>
  </TabPage>
</template>
