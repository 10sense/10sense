<script setup lang="ts">
import { BTableSimple, BTbody, BTd, BTh, BThead, BTr } from 'bootstrap-vue-next'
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
    <BTableSimple
      small
      responsive
      class="mt-1 mb-3"
    >
      <caption class="visually-hidden">
        {{
          caption
        }}
      </caption>
      <BThead>
        <BTr>
          <BTh scope="col">{{ $t('settings.updates.status.detail.changes.columns.name') }}</BTh>
          <BTh scope="col">{{ $t('settings.updates.status.detail.changes.columns.current') }}</BTh>
          <BTh scope="col">{{ $t('settings.updates.status.detail.changes.columns.next') }}</BTh>
        </BTr>
      </BThead>
      <BTbody>
        <BTr
          v-for="change in changes"
          :key="change.name"
        >
          <BTh
            scope="row"
            class="fw-normal text-break"
          >
            <PackageNameDetails :name="change.name" />
          </BTh>
          <BTd class="text-break">
            {{ change.current || $t('settings.updates.status.detail.changes.none') }}
          </BTd>
          <BTd class="text-break">
            {{ change.next || $t('settings.updates.status.detail.changes.none') }}
          </BTd>
        </BTr>
      </BTbody>
    </BTableSimple>
  </CollapsibleSection>
</template>
