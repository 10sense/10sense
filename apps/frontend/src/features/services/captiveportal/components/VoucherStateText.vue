<script setup lang="ts">
import type { VoucherState } from '../stores/vouchers'

/** A voucher's state, in words. */
defineProps<{ state: VoucherState }>()
</script>

<template>
  <template v-if="state === 'valid'">{{
    $t('services.captive_portal.vouchers.states.valid')
  }}</template>
  <template v-else-if="state === 'expired'">{{
    $t('services.captive_portal.vouchers.states.expired')
  }}</template>
  <template v-else>{{ $t('services.captive_portal.vouchers.states.unused') }}</template>
</template>
