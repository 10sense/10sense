<script setup lang="ts">
import { computed } from 'vue'
import CopyableLabel from '@/features/app/components/CopyableLabel.vue'
import { addressContext } from '@/features/app/addressContext'
import IpAddressLabel from '@/features/app/components/IpAddressLabel.vue'
import { formatBytes } from '@/lib/format'
import FactItem from '@/features/app/components/facts/FactItem.vue'
import { vpnPaths } from '../../paths'
import { useSadStore } from '../stores/sad'
import KernelEntryDrawer from './KernelEntryDrawer.vue'

/** A security association, read-only, and dropping it. */
const props = defineProps<{ id: string }>()
const store = useSadStore()

const entry = computed(() => store.list.rows.find(({ id }) => id === props.id))
</script>

<template>
  <KernelEntryDrawer
    :entry="entry"
    :loaded="store.isLoaded"
    :failed="!!store.list.error"
    :denied="store.list.denied"
    :drop="store.drop"
    :title="$t('vpn.ipsec_databases.sad.title_one')"
    :heading="entry ? `${entry.protocol.toUpperCase()} ${entry.spi}` : ''"
    :close-to="vpnPaths.ipsecSad"
    :drop-title="$t('vpn.ipsec_databases.sad.drop.title', { spi: entry?.spi ?? '' })"
    :drop-message="$t('vpn.ipsec_databases.sad.drop.message')"
  >
    <template #default="{ entry: sa }">
      <FactItem
        :label="$t('vpn.ipsec_databases.fields.source')"
        :empty="!sa.source"
      >
        <IpAddressLabel
          :address="sa.source"
          :context="addressContext('vpn-peer', { description: sa.tunnel.phase1 })"
        />
      </FactItem>
      <FactItem
        :label="$t('vpn.ipsec_databases.fields.destination')"
        :empty="!sa.destination"
      >
        <IpAddressLabel
          :address="sa.destination"
          :context="addressContext('vpn-peer', { description: sa.tunnel.phase1 })"
        />
      </FactItem>
      <FactItem
        :label="$t('vpn.ipsec_databases.sad.fields.protocol')"
        :empty="!sa.protocol"
        >{{ sa.protocol.toUpperCase() }}</FactItem
      >
      <FactItem
        :label="$t('vpn.ipsec_databases.sad.fields.spi')"
        :empty="!sa.spi"
      >
        <CopyableLabel>{{ sa.spi }}</CopyableLabel>
      </FactItem>
      <FactItem
        :label="$t('vpn.ipsec_databases.fields.mode')"
        :empty="!sa.mode"
        >{{ sa.mode }}</FactItem
      >
      <FactItem
        :label="$t('vpn.ipsec_databases.sad.fields.state')"
        :empty="!sa.state"
        >{{ sa.state }}</FactItem
      >
      <FactItem
        :label="$t('vpn.ipsec_databases.sad.fields.encryption')"
        :empty="!sa.encryption"
        >{{ sa.encryption }}</FactItem
      >
      <FactItem
        :label="$t('vpn.ipsec_databases.sad.fields.authentication')"
        :empty="!sa.authentication"
        >{{ sa.authentication }}</FactItem
      >
      <FactItem
        :label="$t('vpn.ipsec_databases.sad.fields.replay')"
        :empty="!sa.replay"
        >{{ sa.replay }}</FactItem
      >
      <FactItem
        :label="$t('vpn.ipsec_databases.sad.fields.bytes')"
        :empty="sa.bytes === null"
        >{{ formatBytes(sa.bytes ?? 0) }}</FactItem
      >
      <FactItem
        :label="$t('vpn.ipsec_databases.sad.fields.created')"
        :empty="!sa.created"
        >{{ sa.created }}</FactItem
      >
      <FactItem
        :label="$t('vpn.ipsec_databases.sad.fields.last_used')"
        :empty="!sa.lastUsed"
        >{{ sa.lastUsed }}</FactItem
      >
    </template>
  </KernelEntryDrawer>
</template>
