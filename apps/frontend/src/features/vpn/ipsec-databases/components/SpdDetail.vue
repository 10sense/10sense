<script setup lang="ts">
import { computed } from 'vue'
import { addressContext } from '@/features/app/addressContext'
import IpAddressLabel from '@/features/app/components/IpAddressLabel.vue'
import FactItem from '@/features/app/components/facts/FactItem.vue'
import { vpnPaths } from '../../paths'
import { useSpdStore } from '../stores/spd'
import DirectionLabel from './DirectionLabel.vue'
import KernelEntryDrawer from './KernelEntryDrawer.vue'

/** A security policy, read-only, and dropping it. */
const props = defineProps<{ id: string }>()
const store = useSpdStore()

const entry = computed(() => store.list.rows.find(({ id }) => id === props.id))
</script>

<template>
  <KernelEntryDrawer
    :entry="entry"
    :loaded="store.isLoaded"
    :failed="!!store.list.error"
    :denied="store.list.denied"
    :drop="store.drop"
    :title="$t('vpn.ipsec_databases.spd.title_one')"
    :heading="entry ? `${entry.source} → ${entry.destination}` : ''"
    :close-to="vpnPaths.ipsecSpd"
    :drop-title="
      $t('vpn.ipsec_databases.spd.drop.title', {
        source: entry?.source ?? '',
        destination: entry?.destination ?? '',
      })
    "
    :drop-message="$t('vpn.ipsec_databases.spd.drop.message')"
  >
    <template #default="{ entry: policy }">
      <FactItem
        :label="$t('vpn.ipsec_databases.fields.source')"
        :empty="!policy.source"
      >
        <IpAddressLabel
          :address="policy.source"
          :context="addressContext('vpn-peer', { description: policy.tunnel.phase1 })"
        />
      </FactItem>
      <FactItem
        :label="$t('vpn.ipsec_databases.fields.destination')"
        :empty="!policy.destination"
      >
        <IpAddressLabel
          :address="policy.destination"
          :context="addressContext('vpn-peer', { description: policy.tunnel.phase1 })"
        />
      </FactItem>
      <FactItem
        :label="$t('vpn.ipsec_databases.spd.fields.direction')"
        :empty="!policy.direction"
      >
        <DirectionLabel :direction="policy.direction" />
      </FactItem>
      <FactItem
        :label="$t('vpn.ipsec_databases.spd.fields.type')"
        :empty="!policy.type"
        >{{ policy.type }}</FactItem
      >
      <FactItem
        :label="$t('vpn.ipsec_databases.spd.fields.protocol')"
        :empty="!policy.protocol"
        >{{ policy.protocol.toUpperCase() }}</FactItem
      >
      <FactItem
        :label="$t('vpn.ipsec_databases.fields.mode')"
        :empty="!policy.mode"
        >{{ policy.mode }}</FactItem
      >
      <FactItem
        :label="$t('vpn.ipsec_databases.spd.fields.upperspec')"
        :empty="!policy.upperspec"
        >{{ policy.upperspec }}</FactItem
      >
      <FactItem
        :label="$t('vpn.ipsec_databases.spd.fields.level')"
        :empty="!policy.level"
        >{{ policy.level }}</FactItem
      >
      <FactItem
        :label="$t('vpn.ipsec_databases.spd.fields.endpoints')"
        wide
        :empty="policy.endpoints.length === 0"
      >
        <template
          v-for="(endpoint, i) in policy.endpoints"
          :key="i"
        >
          <!-- The copy icon hangs after the address: room for it. -->
          <span
            v-if="i > 0"
            class="mx-4"
            >{{ '→' }}</span
          >
          <IpAddressLabel
            :address="endpoint"
            :context="addressContext('vpn-peer', { description: policy.tunnel.phase1 })"
          />
        </template>
      </FactItem>
    </template>
  </KernelEntryDrawer>
</template>
