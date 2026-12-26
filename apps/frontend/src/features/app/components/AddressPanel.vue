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
import { singleIp, type AddressContext, type AddressFact } from '../addressContext'
import { useAddressLookupStore, type Neighbor } from '../stores/addressLookupStore'
import AddressFacts from './AddressFacts.vue'
import CopyableLabel from './CopyableLabel.vue'
import DetailItem from './facts/DetailItem.vue'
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

type Fact = [key: AddressFact['key'], value: string | undefined]
const known = (facts: Fact[]): AddressFact[] =>
  facts.flatMap(([key, value]) => (value ? [{ key, value }] : []))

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
  ])
  const added = all.filter(
    ({ key, value }) => !facts.value.some((fact) => fact.key === key && fact.value === value)
  )
  return added.length > 0 || lastSeen !== null ? added : all
}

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
      <template v-if="facts.length > 0">
        <hr class="my-2" />
        <AddressFacts :facts="facts" />
      </template>
      <section v-if="store.neighbors.data?.length">
        <hr class="my-2" />
        <h3 class="text-body-medium font-weight-semibold mb-1">
          {{ $t('app.address_panel.neighbors.title') }}
        </h3>
        <AddressFacts
          v-for="(neighbor, i) in store.neighbors.data"
          :key="i"
          :class="{ 'mt-3': i > 0 }"
          :facts="neighborFacts(neighbor)"
        >
          <DetailItem
            v-if="neighbor.lastSeen !== null"
            :label="$t('app.address_panel.fields.last_seen')"
            ><RelativeTime :time="neighbor.lastSeen"
          /></DetailItem>
        </AddressFacts>
      </section>
    </v-card>
  </v-context-popover>
</template>
