<script setup lang="ts">
import type { AddressFact } from '../addressContext'
import CopyableLabel from './CopyableLabel.vue'
import DetailItem from './facts/DetailItem.vue'
import DetailList from './facts/DetailList.vue'
import NetworkInterfaceLabel from './interfaces/NetworkInterfaceLabel.vue'

/** Facts about an address, in its card (`AddressPanel`): names and MAC addresses copy. */
defineProps<{ facts: AddressFact[] }>()
/** More `DetailItem`s, after the facts. */
defineSlots<{ default?(): unknown }>()
</script>

<template>
  <DetailList>
    <DetailItem
      v-for="{ key, value } in facts"
      :key="key"
      :label="$t(`app.address_panel.fields.${key}`)"
    >
      <CopyableLabel v-if="key === 'hostname' || key === 'mac'">{{ value }}</CopyableLabel>
      <NetworkInterfaceLabel
        v-else-if="key === 'interface'"
        :name="value"
      />
      <template v-else>{{ value }}</template>
    </DetailItem>
    <slot />
  </DetailList>
</template>
