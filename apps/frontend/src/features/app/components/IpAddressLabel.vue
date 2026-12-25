<script setup lang="ts">
import { computed, nextTick, ref, useTemplateRef } from 'vue'
import type { AddressContext } from '../addressContext'
import { portText } from '../endpoint'
import AddressPanel from './AddressPanel.vue'

/**
 * An IP address shown as data. A click opens a card with what is known about
 * it, where it can be copied. For anywhere but in a form, or in a row that
 * opens a record.
 */
const { address, port = '' } = defineProps<{
  /**
   * As the firewall gives it: an IP, a network, an IP and port in one, or at
   * times a host name (a DNS client, a ping target). `singleIp` tells.
   */
  address: string
  /** Where it is a field of its own: shown, and copied, after the address. */
  port?: string
  /** The question it raises here, and what is known about it: the card shows the facts. */
  context: AddressContext
}>()

const button = useTemplateRef<HTMLButtonElement>('button')
const open = ref(false)
const portShown = computed(() => portText({ address, port }))

async function close() {
  open.value = false
  await nextTick()
  // Back from the card, unless a click has already moved it elsewhere.
  if (document.activeElement === document.body) button.value?.focus()
}
</script>

<template>
  <!-- Not a v-btn: it reads as the text around it. -->
  <button
    ref="button"
    type="button"
    class="bg-transparent pa-0 border-0 text-start"
    aria-haspopup="dialog"
    :aria-expanded="open"
    @click="open = !open"
  >
    <!-- With a port, a line may break before it, not inside the address. -->
    <code v-if="port"
      ><span class="text-no-wrap">{{ address }}</span
      ><wbr /><span class="text-no-wrap">{{ portShown }}</span></code
    >
    <code v-else>{{ address }}</code>
  </button>
  <AddressPanel
    v-if="open && button"
    :address="address"
    :text="address + portShown"
    :context="context"
    :target="button"
    @close="close"
  />
</template>
