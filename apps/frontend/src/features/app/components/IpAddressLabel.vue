<script setup lang="ts">
import type { AddressContext } from '../addressContext'
import { portText } from '../endpoint'
import CopyableLabel from './CopyableLabel.vue'

/**
 * An IP address shown as data, which copies when it is clicked: anywhere but in
 * a form, or in a row that opens a record.
 */
const { port = '' } = defineProps<{
  /**
   * As the firewall gives it: an IP, a network, an IP and port in one, or at
   * times a host name (a DNS client, a ping target). Check before looking it up.
   */
  address: string
  /** Where it is a field of its own: shown, and copied, after the address. */
  port?: string
  /** The question it raises here, and what is known about it; nothing shows it yet. */
  context: AddressContext
}>()
</script>

<template>
  <CopyableLabel>
    <!-- With a port, a line may break before it, not inside the address. -->
    <code v-if="port"
      ><span class="text-no-wrap">{{ address }}</span
      ><wbr /><span class="text-no-wrap">{{ portText({ address, port }) }}</span></code
    >
    <code v-else>{{ address }}</code>
  </CopyableLabel>
</template>
