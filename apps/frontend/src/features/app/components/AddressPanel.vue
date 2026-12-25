<script setup lang="ts">
import { computed, nextTick, useId, useTemplateRef, watch, type ComponentPublicInstance } from 'vue'
import { useTranslation } from 'i18next-vue'
import { unrefElement } from '@vueuse/core'
import { firewallPaths } from '@/features/firewall/paths'
import { formatDateTime } from '@/lib/format'
import { singleIp, type AddressContext } from '../addressContext'
import { useAddressLookupStore, type Neighbor } from '../stores/addressLookupStore'
import CopyableLabel from './CopyableLabel.vue'
import DetailList from './facts/DetailList.vue'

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

const { t } = useTranslation()
const store = useAddressLookupStore()
const titleId = useId()
const card = useTemplateRef<ComponentPublicInstance>('card')

watch(() => singleIp(props.address), store.lookUp, { immediate: true })

type Item = [label: string, value: string | undefined]
const known = (items: Item[]) => items.filter((item): item is [string, string] => !!item[1])

const facts = computed(() => {
  const { context } = props
  return known([
    [t('app.address_panel.fields.hostname'), context.hostname],
    [t('app.address_panel.fields.description'), context.description],
    [t('app.address_panel.fields.identity'), context.identity],
    [t('app.address_panel.fields.interface'), context.interfaceName],
    [t('app.address_panel.fields.mac'), context.mac],
    [t('app.address_panel.fields.vendor'), context.vendor],
    [t('app.address_panel.fields.client_id'), context.clientId],
  ])
})

/**
 * What a device adds to the facts above it, which are not repeated: another MAC
 * address shows, the same one does not. All of it when it adds nothing.
 */
function neighborFacts({ mac, vendor, interfaceName, lastSeen }: Neighbor) {
  const all = known([
    [t('app.address_panel.fields.mac'), mac],
    [t('app.address_panel.fields.vendor'), vendor],
    [t('app.address_panel.fields.interface'), interfaceName],
    [
      t('app.address_panel.fields.last_seen'),
      lastSeen === null ? undefined : formatDateTime(lastSeen),
    ],
  ])
  const added = all.filter(
    ([label, value]) => !facts.value.some(([l, v]) => l === label && v === value)
  )
  return added.length > 0 ? added : all
}

const tablePath = (table: string) => ({ path: firewallPaths.diagnosticsAliases, query: { table } })

function onOpened() {
  void nextTick(() => (unrefElement(card) as HTMLElement | undefined)?.focus())
}
</script>

<template>
  <v-menu
    :model-value="true"
    :target="target"
    location="bottom start"
    :close-on-content-click="false"
    @update:model-value="(open: boolean) => open || emit('close')"
    @after-enter="onOpened"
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
        <DetailList :items="facts" />
      </template>
      <section v-if="store.neighbors.data?.length">
        <hr class="my-2" />
        <h3 class="text-body-medium font-weight-semibold mb-1">
          {{ $t('app.address_panel.neighbors.title') }}
        </h3>
        <DetailList
          v-for="(neighbor, i) in store.neighbors.data"
          :key="i"
          :class="{ 'mt-3': i > 0 }"
          :items="neighborFacts(neighbor)"
        />
      </section>
    </v-card>
  </v-menu>
</template>
