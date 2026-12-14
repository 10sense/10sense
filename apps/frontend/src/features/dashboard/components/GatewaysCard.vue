<script setup lang="ts">
import { storeToRefs } from 'pinia'
import { BBadge, BTbody, BTableSimple, BTd, BTh, BThead, BTr } from 'bootstrap-vue-next'
import { useDashboardStore } from '../stores/dashboardStore'
import DashboardCard from './DashboardCard.vue'

const { gateways: data, gatewaysError: error } = storeToRefs(useDashboardStore())
</script>

<template>
  <DashboardCard
    :title="$t('dashboard.gateways.title')"
    :error="error"
    :loaded="data !== null"
  >
    <p
      v-if="data?.length === 0"
      class="mb-0"
    >
      {{ $t('dashboard.gateways.empty') }}
    </p>
    <BTableSimple
      v-else
      responsive
      small
      table-class="align-middle mb-0"
    >
      <BThead>
        <BTr>
          <BTh scope="col">{{ $t('dashboard.gateways.columns.gateway') }}</BTh>
          <BTh scope="col">{{ $t('dashboard.gateways.columns.status') }}</BTh>
          <BTh scope="col">{{ $t('dashboard.gateways.columns.rtt') }}</BTh>
          <BTh scope="col">{{ $t('dashboard.gateways.columns.rttd') }}</BTh>
          <BTh scope="col">{{ $t('dashboard.gateways.columns.loss') }}</BTh>
        </BTr>
      </BThead>
      <BTbody>
        <BTr
          v-for="gateway in data"
          :key="gateway.id"
        >
          <BTh scope="row">
            {{ gateway.name }}
            <span v-if="gateway.active">{{ $t('dashboard.gateways.active') }}</span>
            <small class="d-block fw-normal text-body-secondary">
              {{ gateway.interfaceName }} {{ gateway.address }}
            </small>
          </BTh>
          <BTd>
            <BBadge :variant="gateway.severity">{{ gateway.status }}</BBadge>
          </BTd>
          <BTd>{{ gateway.rtt ?? $t('dashboard.gateways.not_available') }}</BTd>
          <BTd>{{ gateway.rttd ?? $t('dashboard.gateways.not_available') }}</BTd>
          <BTd>{{ gateway.loss ?? $t('dashboard.gateways.not_available') }}</BTd>
        </BTr>
      </BTbody>
    </BTableSimple>
  </DashboardCard>
</template>
