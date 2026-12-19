<script setup lang="ts" generic="Entry extends { id: string; tunnel: Tunnel }">
import { watch } from 'vue'
import { useRouter } from 'vue-router'
import ActionError from '@/features/app/components/ActionError.vue'
import ConfirmingButton from '@/features/app/components/ConfirmingButton.vue'
import DangerZoneSection from '@/features/app/components/DangerZoneSection.vue'
import DetailDrawer from '@/features/app/components/DetailDrawer.vue'
import DrawerFooter from '@/features/app/components/DrawerFooter.vue'
import StateNotice from '@/features/app/components/StateNotice.vue'
import type { ActionSlice } from '@/store/slices'
import FactList from '@/features/app/components/facts/FactList.vue'
import FactItem from '@/features/app/components/facts/FactItem.vue'
import type { Tunnel } from '../stores/kernelDatabase'

/**
 * Drawer of a kernel entry (`kernelDatabaseSlices`): its facts, the tunnel it
 * belongs to, and dropping it. Once dropped, it closes.
 */
const props = defineProps<{
  /** The entry; undefined while the list loads, or once it is gone. */
  entry: Entry | undefined
  /** The list has loaded: without `entry`, it is gone. */
  loaded: boolean
  /** The list failed to load, which its page reports: neither loading nor gone. */
  failed: boolean
  drop: ActionSlice<[entry: Entry]>
  title: string
  heading: string
  closeTo: string
  dropTitle: string
  dropMessage: string
}>()
defineSlots<{
  /** The entry's own `FactItem`s. */
  default(props: { entry: Entry }): unknown
}>()

const router = useRouter()

// A failed drop belongs to the entry it was run on.
watch(
  () => props.entry?.id,
  () => props.drop.clear()
)

async function run(entry: Entry) {
  if (await props.drop.run(entry)) void router.push(props.closeTo)
}
</script>

<template>
  <DetailDrawer
    :loading="!entry && !loaded && !failed"
    :title="title"
    :close-to="closeTo"
  >
    <template v-if="entry">
      <section class="border rounded pa-4 mb-3">
        <h2 class="text-title-large font-weight-semibold text-break mb-3">{{ heading }}</h2>
        <FactList>
          <slot :entry="entry" />
        </FactList>
      </section>

      <section
        class="border rounded pa-4 mb-3"
        aria-labelledby="vpn-ipsec-databases-tunnel"
      >
        <h2
          id="vpn-ipsec-databases-tunnel"
          class="text-body-large font-weight-semibold mb-3"
        >
          {{ $t('vpn.ipsec_databases.tunnel.title') }}
        </h2>
        <FactList>
          <FactItem
            :label="$t('vpn.ipsec_databases.fields.connection')"
            :empty="!entry.tunnel.phase1 && !entry.tunnel.ikeid"
            >{{ entry.tunnel.phase1 || entry.tunnel.ikeid }}</FactItem
          >
          <FactItem
            :label="$t('vpn.ipsec_databases.tunnel.child')"
            :empty="!entry.tunnel.phase2"
            >{{ entry.tunnel.phase2 }}</FactItem
          >
          <FactItem
            :label="$t('vpn.ipsec_databases.fields.reqid')"
            :empty="!entry.tunnel.reqid"
            >{{ entry.tunnel.reqid }}</FactItem
          >
        </FactList>
      </section>

      <ActionError :action="drop" />
      <DangerZoneSection
        :title="$t('vpn.ipsec_databases.danger_zone')"
        :description="$t('vpn.ipsec_databases.drop.description')"
      >
        <template #actions>
          <ConfirmingButton
            color="error"
            variant="flat"
            size="small"
            :title="dropTitle"
            :message="dropMessage"
            :confirm-label="$t('vpn.ipsec_databases.drop.label')"
            :loading="drop.running === entry.id"
            :disabled="drop.busy"
            @confirm="run(entry)"
            >{{ $t('vpn.ipsec_databases.drop.label') }}</ConfirmingButton
          >
        </template>
      </DangerZoneSection>
    </template>
    <StateNotice
      v-else-if="loaded"
      state="empty"
      :message="$t('vpn.ipsec_databases.gone')"
    />
    <template #footer="{ close }"><DrawerFooter @close="close" /></template>
  </DetailDrawer>
</template>
