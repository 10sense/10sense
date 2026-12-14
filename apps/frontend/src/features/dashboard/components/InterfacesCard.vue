<script setup lang="ts">
import { storeToRefs } from 'pinia'
import { BBadge, BTbody, BTableSimple, BTd, BTh, BThead, BTr } from 'bootstrap-vue-next'
import { useDashboardStore } from '../stores/dashboardStore'
import DashboardCard from './DashboardCard.vue'

const { interfaces: data, interfacesError: error } = storeToRefs(useDashboardStore())
</script>

<template>
  <DashboardCard
    :title="$t('dashboard.interfaces.title')"
    :error="error"
    :loaded="data !== null"
  >
    <BTableSimple
      responsive
      small
      table-class="align-middle mb-0"
    >
      <BThead>
        <BTr>
          <BTh scope="col">{{ $t('dashboard.interfaces.columns.interface') }}</BTh>
          <BTh scope="col">{{ $t('dashboard.interfaces.columns.status') }}</BTh>
          <BTh scope="col">{{ $t('dashboard.interfaces.columns.media') }}</BTh>
          <BTh scope="col">{{ $t('dashboard.interfaces.columns.addresses') }}</BTh>
        </BTr>
      </BThead>
      <BTbody>
        <BTr
          v-for="item in data"
          :key="item.id"
        >
          <BTh scope="row">
            {{ item.name }}
            <small class="d-block fw-normal text-body-secondary">{{ item.device }}</small>
          </BTh>
          <BTd>
            <BBadge :variant="item.up ? 'success' : 'danger'">{{
              item.status ?? $t('dashboard.interfaces.status_unknown')
            }}</BBadge>
          </BTd>
          <BTd>{{ item.media }}</BTd>
          <BTd>
            <div
              v-for="address in item.addresses"
              :key="address"
            >
              {{ address }}
            </div>
          </BTd>
        </BTr>
      </BTbody>
    </BTableSimple>
  </DashboardCard>
</template>
