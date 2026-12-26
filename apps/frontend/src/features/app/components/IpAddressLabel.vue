<script setup lang="ts">
import { computed, nextTick, ref, useTemplateRef } from 'vue'
import { unrefElement } from '@vueuse/core'
import { mdiLightbulb } from '@mdi/js'
import type { AddressContext } from '../addressContext'
import { portText } from '../endpoint'
import IpAddressContextPanel from './IpAddressContextPanel.vue'
import HoverIconLabel from './HoverIconLabel.vue'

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

const label = useTemplateRef<InstanceType<typeof HoverIconLabel>>('label')
const button = computed(() => unrefElement(label) as HTMLElement | null | undefined)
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
  <HoverIconLabel
    ref="label"
    :icon="mdiLightbulb"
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
  </HoverIconLabel>
  <IpAddressContextPanel
    v-if="open && button"
    :address="address"
    :text="address + portShown"
    :context="context"
    :target="button"
    @close="close"
  />
</template>
