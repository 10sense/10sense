<script setup lang="ts">
import { severityColor } from '@/features/app/components/table/status'
import { computed, ref, watch } from 'vue'
import ConfirmingButton from '@/features/app/components/ConfirmingButton.vue'
import CopyableLabel from '@/features/app/components/CopyableLabel.vue'
import DangerZoneSection from '@/features/app/components/DangerZoneSection.vue'
import DetailDrawer from '@/features/app/components/DetailDrawer.vue'
import RelativeTime from '@/features/app/components/RelativeTime.vue'
import ActionError from '@/features/app/components/ActionError.vue'
import DrawerFooter from '@/features/app/components/DrawerFooter.vue'
import StateNotice from '@/features/app/components/StateNotice.vue'
import { formatDateTime, formatDuration } from '@/lib/format'
import { servicesPaths } from '../../paths'
import { useCaptivePortalVouchersStore } from '../stores/vouchers'
import { stateVariant } from '../voucherState'
import VoucherStateText from './VoucherStateText.vue'
import FactItem from '@/features/app/components/facts/FactItem.vue'
import FactList from '@/features/app/components/facts/FactList.vue'

/** A voucher, read-only, and expiring it while it can still be used. */
const props = defineProps<{ id: string }>()
const store = useCaptivePortalVouchersStore()

const voucher = computed(() => store.list.rows.find(({ id }) => id === props.id))

/** The voucher an expiry was tried on: its failure belongs to it alone. */
const triedId = ref<string>()
const failedError = computed(() =>
  store.expire.error && triedId.value === props.id ? store.expire.error : undefined
)
// Its `ActionError` goes with it, and starts afresh.
watch(
  () => voucher.value?.id,
  () => (triedId.value = undefined)
)
async function expire(id: string) {
  triedId.value = id
  await store.expire.run(id)
}
</script>

<template>
  <DetailDrawer
    :loading="!voucher && !store.isLoaded && !store.list.error"
    :title="$t('services.captive_portal.vouchers.title_one')"
    :close-to="servicesPaths.captivePortalVouchers"
  >
    <template v-if="voucher">
      <section class="border rounded pa-4 mb-3">
        <h2 class="text-title-large font-weight-semibold text-break mb-3">
          <CopyableLabel>{{ voucher.id }}</CopyableLabel>
        </h2>
        <FactList>
          <FactItem :label="$t('services.captive_portal.vouchers.columns.group')">{{
            voucher.group
          }}</FactItem>
          <FactItem :label="$t('services.captive_portal.vouchers.columns.state')">
            <v-status-chip :color="severityColor(stateVariant(voucher.state))"
              ><VoucherStateText :state="voucher.state"
            /></v-status-chip>
          </FactItem>
          <FactItem :label="$t('services.captive_portal.vouchers.columns.valid_from')">
            <CopyableLabel
              v-if="voucher.from"
              :content="formatDateTime(voucher.from)"
              ><RelativeTime :time="voucher.from"
            /></CopyableLabel>
            <span
              v-else
              class="text-disabled"
              >–</span
            >
          </FactItem>
          <FactItem :label="$t('services.captive_portal.vouchers.columns.valid_to')">
            <CopyableLabel
              v-if="voucher.to"
              :content="formatDateTime(voucher.to)"
              ><RelativeTime :time="voucher.to"
            /></CopyableLabel>
            <span
              v-else
              class="text-disabled"
              >–</span
            >
          </FactItem>
          <FactItem :label="$t('services.captive_portal.vouchers.columns.validity')">{{
            formatDuration(voucher.validity)
          }}</FactItem>
          <FactItem :label="$t('services.captive_portal.vouchers.columns.expires')">
            <CopyableLabel
              v-if="voucher.expires"
              :content="formatDateTime(voucher.expires)"
              ><RelativeTime :time="voucher.expires"
            /></CopyableLabel>
            <template v-else>{{ $t('services.captive_portal.vouchers.never') }}</template>
          </FactItem>
        </FactList>
      </section>

      <DangerZoneSection
        v-if="voucher.state !== 'expired'"
        :title="$t('services.common.danger_zone')"
      >
        <ActionError :action="store.expire" />
        <template #actions>
          <ConfirmingButton
            :color="failedError ? 'warning' : 'error'"
            variant="flat"
            size="small"
            :title="$t('services.captive_portal.vouchers.expire.title')"
            :message="$t('services.captive_portal.vouchers.expire.message')"
            :confirm-label="$t('services.captive_portal.vouchers.expire.label')"
            :loading="store.expire.busy"
            :disabled="!!failedError"
            @confirm="expire(voucher.id)"
          >
            {{
              failedError
                ? $t('services.captive_portal.vouchers.expire.failed_label')
                : $t('services.captive_portal.vouchers.expire.label')
            }}
          </ConfirmingButton>
        </template>
      </DangerZoneSection>
    </template>
    <StateNotice
      v-else-if="store.isLoaded"
      state="empty"
      :message="$t('services.captive_portal.vouchers.gone')"
    />
    <template #footer="{ close }"><DrawerFooter @close="close" /></template>
  </DetailDrawer>
</template>
