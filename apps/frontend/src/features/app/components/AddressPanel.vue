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
import { useAddressLookupStore, type Neighbor } from '../stores/addressLookupStore'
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

/** `key` is its label's, in the catalog. */
type Fact =
  | {
      key: 'hostname' | 'description' | 'identity' | 'interface' | 'mac' | 'vendor' | 'client_id'
      value: string
    }
  | { key: 'last_seen'; value: number }
type Known = [key: Fact['key'], value: Fact['value'] | null | undefined]
const known = (facts: Known[]) =>
  facts.flatMap(([key, value]) => (value ? [{ key, value } as Fact] : []))

const facts = computed(() => {
  const { context } = props
  return known([
    ['hostname', context.hostname],
    ['description', context.description],
    ['identity', context.identity],
    ['interface', context.interfaceName],
    ['mac', context.mac],
    ['vendor', context.vendor],
    ['client_id', context.clientId],
  ])
})

/**
 * What a device adds to the facts above it, which are not repeated: another MAC
 * address shows, the same one does not. All of it when it adds nothing.
 */
function neighborFacts({ mac, vendor, interfaceName, lastSeen }: Neighbor) {
  const all = known([
    ['mac', mac],
    ['vendor', vendor],
    ['interface', interfaceName],
    ['last_seen', lastSeen],
  ])
  const added = all.filter(
    ({ key, value }) => !facts.value.some((fact) => fact.key === key && fact.value === value)
  )
  return added.length > 0 ? added : all
}

/** What the screen knows, then each device; the first device has their title. */
const blocks = computed(() =>
  [
    { isNeighbor: false, facts: facts.value },
    ...(store.neighbors.data ?? []).map((neighbor, i) => ({
      isNeighbor: i === 0,
      facts: neighborFacts(neighbor),
    })),
  ].filter((block) => block.facts.length > 0)
)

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
      max-width="24rem"
      class="pa-3"
    >
      <div class="d-flex flex-wrap align-center ga-1">
        <!-- The margin is for the copy icon, which hangs after the text. -->
        <h2
          :id="titleId"
          class="text-body-large font-weight-semibold text-break me-5"
        >
          <CopyableLabel
            ><code>{{ text }}</code></CopyableLabel
          >
        </h2>
        <div
          role="status"
          class="d-flex flex-wrap align-center ga-1"
        >
          <template v-if="store.aliases.data?.length">
            <span class="d-sr-only">{{ $t('app.address_panel.aliases.title') }}</span>
            <v-status-chip
              v-for="table in store.aliases.data"
              :key="table"
              color="info"
              :to="tablePath(table)"
              @click="emit('close')"
              >{{ table }}</v-status-chip
            >
          </template>
          <v-spinner
            v-if="store.aliases.loading || store.neighbors.loading"
            :aria-label="$t('common.loading')"
          />
        </div>
      </div>
      <section
        v-for="(block, i) in blocks"
        :key="i"
      >
        <hr class="my-2" />
        <h3
          v-if="block.isNeighbor"
          class="text-body-medium font-weight-semibold mb-1"
        >
          {{ $t('app.address_panel.neighbors.title') }}
        </h3>
        <v-list
          :lines="false"
          class="py-0"
        >
          <v-list-item
            v-for="fact in block.facts"
            :key="fact.key"
            :subtitle="$t(`app.address_panel.fields.${fact.key}`)"
            class="px-0 text-break"
          >
            <RelativeTime
              v-if="fact.key === 'last_seen'"
              :time="fact.value"
            />
            <CopyableLabel v-else-if="fact.key === 'hostname' || fact.key === 'mac'">{{
              fact.value
            }}</CopyableLabel>
            <NetworkInterfaceLabel
              v-else-if="fact.key === 'interface'"
              :name="fact.value"
            />
            <template v-else>{{ fact.value }}</template>
          </v-list-item>
        </v-list>
      </section>
    </v-card>
  </v-context-popover>
</template>
