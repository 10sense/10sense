<script setup lang="ts">
import CollapsibleSection from '../common/CollapsibleSection.vue'
import type { PackageChange } from '../../stores/updates/firmwareStatus'
import PackageNameDetails from './PackageNameDetails.vue'

/**
 * The packages that one kind of change applies to, as in upstream's update
 * list: a heading that opens and closes the table, closed at first.
 */
defineProps<{
  caption: string
  changes: PackageChange[]
}>()
</script>

<template>
  <CollapsibleSection :title="caption">
    <v-table class="mt-1 mb-3">
      <caption class="d-sr-only">
        {{
          caption
        }}
      </caption>
      <thead>
        <tr>
          <th scope="col">{{ $t('settings.updates.status.detail.changes.columns.name') }}</th>
          <th scope="col">{{ $t('settings.updates.status.detail.changes.columns.current') }}</th>
          <th scope="col">{{ $t('settings.updates.status.detail.changes.columns.next') }}</th>
        </tr>
      </thead>
      <tbody>
        <tr
          v-for="change in changes"
          :key="change.name"
        >
          <td
            role="rowheader"
            class="font-weight-regular text-break"
          >
            <PackageNameDetails :name="change.name" />
          </td>
          <td class="text-break">
            {{ change.current || $t('settings.updates.status.detail.changes.none') }}
          </td>
          <td class="text-break">
            {{ change.next || $t('settings.updates.status.detail.changes.none') }}
          </td>
        </tr>
      </tbody>
    </v-table>
  </CollapsibleSection>
</template>
