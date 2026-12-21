<script setup lang="ts">
import type { DhcpLease } from './data'

/** KeaLeases.js and DnsmasqLeases.js: a lease per row, its host's name, MAC and address. */
defineProps<{ leases: DhcpLease[] }>()
</script>

<template>
  <v-table
    density="compact"
    class="mb-0"
  >
    <tbody>
      <tr
        v-for="lease in leases"
        :key="`${lease.mac}-${lease.address}`"
      >
        <th scope="row">
          {{ lease.hostname || $t('dashboard.leases.no_hostname') }}
          <div class="text-body-small text-medium-emphasis font-weight-regular">
            {{ lease.mac }}
          </div>
        </th>
        <td>{{ lease.address }}</td>
      </tr>
    </tbody>
  </v-table>
</template>
