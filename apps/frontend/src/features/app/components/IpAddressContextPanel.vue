<script setup lang="ts">
import {
  computed,
  nextTick,
  ref,
  useId,
  useTemplateRef,
  watch,
  type ComponentPublicInstance,
} from 'vue'
import { unrefElement } from '@vueuse/core'
import { firewallPaths } from '@/features/firewall/paths'
import { singleIp, type AddressContext } from '../addressContext'
import { useAddressLookupStore } from '../stores/addressLookupStore'
import CopyableLabel from './CopyableLabel.vue'
import NetworkInterfaceLabel from './interfaces/NetworkInterfaceLabel.vue'
import RelativeTime from './RelativeTime.vue'

/**
 * The card under an address that was clicked (`IpAddressLabel`): what the
 * screen knows about it, then what the firewall does. It looks like a row's
 * card (`RowCard`) but holds buttons and links, so it is a dialog that takes
 * the focus. Mounted while it is open.
 *
 * A lookup without an answer (nothing found, failed, or not permitted) shows
 * nothing: the card adds to the page and is not where a problem is solved.
 */
const props = defineProps<{
  address: string
  /** The address as it is shown, with its port: the title, and what is copied. */
  text: string
  context: AddressContext
  /** What it hangs under. */
  target: HTMLElement
}>()
const emit = defineEmits<{ close: [] }>()

const store = useAddressLookupStore()
const titleId = useId()
/** Closing slides the card away first; `close` comes when it is gone. */
const open = ref(true)
const card = useTemplateRef<ComponentPublicInstance>('card')

watch(() => singleIp(props.address), store.lookUp, { immediate: true })

/** Whether the screen knows more than the address and its name. */
const hasFacts = computed(() => {
  const { hostname, description, identity, interfaceName, mac, vendor, clientId } = props.context
  return !!(hostname || description || identity || interfaceName || mac || vendor || clientId)
})

/**
 * The devices with only what they add to the facts above them: another MAC
 * address shows, the same one does not. A device that adds nothing is left out.
 */
const neighbors = computed(() => {
  const { context } = props
  return (store.neighbors.data ?? [])
    .map(({ mac, vendor, interfaceName, lastSeen }) => ({
      mac: mac === context.mac ? '' : mac,
      vendor: vendor === context.vendor ? '' : vendor,
      interfaceName: interfaceName === context.interfaceName ? '' : interfaceName,
      lastSeen,
    }))
    .filter((device) => Object.values(device).some(Boolean))
})

const tablePath = (table: string) => ({ path: firewallPaths.diagnosticsAliases, query: { table } })

function onOpened() {
  void nextTick(() => (unrefElement(card) as HTMLElement | undefined)?.focus())
}
</script>

<template>
  <v-context-popover
    v-model="open"
    :target="target"
    @after-enter="onOpened"
    @after-leave="emit('close')"
  >
    <v-card
      ref="card"
      role="dialog"
      :aria-labelledby="titleId"
      tabindex="-1"
      min-width="24rem"
      max-width="32rem"
      min-height="24rem"
      color="bg-surface-light"
    >
      <v-card-title class="bg-background">
        <h2
          :id="titleId"
          class="text-title-large text-break"
        >
          <CopyableLabel
            ><code>{{ text }}</code></CopyableLabel
          >

          <template v-if="store.aliases.data?.length">
            <span class="d-sr-only">{{ $t('app.address_panel.aliases.title') }}</span>
            <v-status-chip
              v-for="table in store.aliases.data"
              :key="table"
              :to="tablePath(table)"
              @click="emit('close')"
              class="ml-2"
              color="info"
              >{{ table }}</v-status-chip
            >
            <v-spinner
              v-if="store.aliases.loading || store.neighbors.loading"
              :aria-label="$t('common.loading')"
            />
          </template>
        </h2>
      </v-card-title>
      <v-divider />
      <v-card-item v-if="hasFacts">
        <v-list
          :lines="false"
          bg-color="transparent"
          class="py-0"
        >
          <v-list-item
            v-if="context.hostname"
            :subtitle="$t('app.address_panel.fields.hostname')"
            class="px-0 text-break"
          >
            <CopyableLabel>{{ context.hostname }}</CopyableLabel>
          </v-list-item>
          <v-list-item
            v-if="context.description"
            :subtitle="$t('app.address_panel.fields.description')"
            class="px-0 text-break"
          >
            {{ context.description }}
          </v-list-item>
          <v-list-item
            v-if="context.identity"
            :subtitle="$t('app.address_panel.fields.identity')"
            class="px-0 text-break"
          >
            {{ context.identity }}
          </v-list-item>
          <v-list-item
            v-if="context.interfaceName"
            :subtitle="$t('app.address_panel.fields.interface')"
            class="px-0 text-break"
          >
            <NetworkInterfaceLabel :name="context.interfaceName" />
          </v-list-item>
          <v-list-item
            v-if="context.mac"
            :subtitle="$t('app.address_panel.fields.mac')"
            class="px-0 text-break"
          >
            <CopyableLabel>{{ context.mac }}</CopyableLabel>
          </v-list-item>
          <v-list-item
            v-if="context.vendor"
            :subtitle="$t('app.address_panel.fields.vendor')"
            class="px-0 text-break"
          >
            {{ context.vendor }}
          </v-list-item>
          <v-list-item
            v-if="context.clientId"
            :subtitle="$t('app.address_panel.fields.client_id')"
            class="px-0 text-break"
          >
            {{ context.clientId }}
          </v-list-item>
        </v-list>
      </v-card-item>
      <v-card-item v-if="neighbors.length">
        <h3 class="text-body-medium font-weight-semibold mb-1">
          {{ $t('app.address_panel.neighbors.title') }}
        </h3>
        <v-list
          v-for="(device, i) in neighbors"
          :key="i"
          :lines="false"
          bg-color="transparent"
          class="py-0"
        >
          <v-list-item
            v-if="device.mac"
            :subtitle="$t('app.address_panel.fields.mac')"
            class="px-0 text-break"
          >
            <CopyableLabel>{{ device.mac }}</CopyableLabel>
          </v-list-item>
          <v-list-item
            v-if="device.vendor"
            :subtitle="$t('app.address_panel.fields.vendor')"
            class="px-0 text-break"
          >
            <CopyableLabel>{{ device.vendor }}</CopyableLabel>
          </v-list-item>
          <v-list-item
            v-if="device.interfaceName"
            :subtitle="$t('app.address_panel.fields.interface')"
            class="px-0 text-break"
          >
            <NetworkInterfaceLabel :name="device.interfaceName" />
          </v-list-item>
          <v-list-item
            v-if="device.lastSeen"
            :subtitle="$t('app.address_panel.fields.last_seen')"
            class="px-0 text-break"
          >
            <RelativeTime :time="device.lastSeen" />
          </v-list-item>
        </v-list>
      </v-card-item>
    </v-card>
  </v-context-popover>
</template>
