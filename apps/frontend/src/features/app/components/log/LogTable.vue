<script setup lang="ts">
import { computed, nextTick, onMounted, shallowRef, useTemplateRef, watch } from 'vue'
import { useTranslation } from 'i18next-vue'
import { until } from '@vueuse/core'
import { useDefaults } from 'vuetify'
import { VDataTableVirtual } from 'vuetify/components/VDataTable'
import { mdiArrowDown } from '@mdi/js'
import type { DataColumn } from '@/features/app/components/table/useColumns'
import { useFillHeight } from '@/features/app/composables/useFillHeight'
import { formatDateTime } from '@/lib/format'
import { useMessage } from '@/lib/useMessage'
import type { Log, LogEntry } from '../../stores/logStore'
import { severityClass } from './severities'

/**
 * A log's entries, the oldest at the top and the newest at the bottom, in a table that
 * fills the window and scrolls by itself. It opens at the bottom; near the top
 * it loads older entries. At the bottom it follows new ones; elsewhere they never move
 * it: an arrow says how many there are below, and goes to them.
 */
const props = defineProps<{
  log: Log
  headers: readonly DataColumn<LogEntry>[]
  /** Names the table for screen readers. */
  caption: string
}>()
const emit = defineEmits<{
  /** The newest entries are wanted, and the log is too far behind to add them (`Log.behind`). */
  reload: []
}>()

useDefaults()
const { t } = useTranslation()
const { render } = useMessage()

/** Vuetify draws every cell as `<td>`: the entry's time is its row header to screen readers. */
const columns = computed(() =>
  props.headers.map((header) =>
    header.rowHeader
      ? { ...header, cellProps: { ...(header.cellProps as object), role: 'rowheader' } }
      : header
  )
)

const rowProps = ({ item }: { item: LogEntry }) => ({
  'data-entry': item.id,
  class: severityClass(item.severity),
})

const root = useTemplateRef<HTMLElement>('root')
const table = useTemplateRef<InstanceType<typeof VDataTableVirtual>>('table')
/** The part above the entries, inside what scrolls. */
const before = useTemplateRef<HTMLElement>('before')
/** Some rows and the header, in a window with no room for more. */
const MIN_HEIGHT = 240
const height = useFillHeight(root, MIN_HEIGHT)

/** The table's own scrolling element, which Vuetify does not hand out. */
const scroller = () => root.value?.querySelector<HTMLElement>('.v-table__wrapper')
onMounted(() => {
  // It can scroll, so the keyboard must reach it, and it takes the focus from the arrow.
  const element = scroller()
  element?.setAttribute('tabindex', '0')
  element?.setAttribute('role', 'region')
  element?.setAttribute('aria-label', props.caption)
  // Inline style kept: Vuetify corrects the scroll position as it measures rows, and has
  // no prop or utility to keep the browser from doing the same on top of it.
  if (element) element.style.overflowAnchor = 'none'
})

const frame = () => new Promise((resolve) => requestAnimationFrame(resolve))

/** Older entries load only once the newest are in view, or they would at once. */
const settled = shallowRef(false)
const lastId = computed(() => props.log.rows.at(-1)?.id ?? -Infinity)
/** The newest entry that has been in view. */
const seenId = shallowRef(-Infinity)
const atEnd = shallowRef(false)

async function toNewest() {
  await nextTick()
  table.value?.scrollToIndex(props.log.rows.length - 1, 'end')
  // It goes by the heights it knows; the rows it then draws may be higher.
  let last = -1
  for (let frames = 0; frames < 10; frames++) {
    await frame()
    const element = scroller()
    if (!element) return
    element.scrollTop = element.scrollHeight
    if (frames > 1 && element.scrollHeight === last) break
    last = element.scrollHeight
  }
}

// Another part of the log.
watch(
  () => props.log.loads,
  async (loads) => {
    settled.value = false
    if (loads === 0) return
    seenId.value = lastId.value
    await toNewest()
    if (loads !== props.log.loads) return
    settled.value = true
    // The row above the entries comes with it, and moves them down.
    await nextTick()
    const element = scroller()
    if (element) element.scrollTop = element.scrollHeight
  },
  { immediate: true, flush: 'post' }
)

// New entries, while at the end: `atEnd` is still of before them, as the browser tells it
// a frame later. Another part of the log goes to its end above.
watch(
  lastId,
  () => {
    if (!settled.value || !atEnd.value) return
    seenId.value = lastId.value
    void toNewest()
  },
  { flush: 'post' }
)
watch(atEnd, (inView) => {
  if (inView) seenId.value = lastId.value
})
// Too many to add, while at the end. Not when the end is reached later: that would take
// away the entries being read.
watch(
  () => props.log.behind,
  (behind) => {
    if (behind && atEnd.value) emit('reload')
  }
)

const unseen = computed(() => {
  const { rows } = props.log
  let count = 0
  while (count < rows.length && rows[rows.length - 1 - count]!.id > seenId.value) count++
  return count
})
const hasNews = computed(
  () => (props.log.behind && !props.log.loading) || (unseen.value > 0 && !atEnd.value)
)
const newsLabel = computed(() =>
  props.log.behind ? t('app.log.behind') : t('app.log.new_entries', { count: unseen.value })
)
/** Said once, when the arrow appears, and not again for each round. */
const announcement = shallowRef('')
watch(hasNews, (now) => (announcement.value = now ? newsLabel.value : ''))

function showNewest() {
  scroller()?.focus({ preventScroll: true })
  if (props.log.behind) emit('reload')
  else void toNewest()
}

async function loadOlder({ done }: { done: (status: 'ok' | 'error') => void }) {
  const { log } = props
  const first = log.rows[0]?.id
  const added = await log.loadOlder()
  // Vuetify keeps the rows in view in their place, one tick after it has the new ones,
  // but not when scrolled to the very top.
  await nextTick()
  await nextTick()
  const element = scroller()
  const above = before.value
  if (added > 0 && first !== undefined && element && above) {
    const { scrollTop } = element
    const end = above.offsetTop + above.offsetHeight
    if (scrollTop <= end) await keepPlace(element, added, first, end - scrollTop)
  }
  // Another search is loading: `ok` would have the loader ask again and again meanwhile.
  await until(() => log.loading).toBe(false)
  done(log.olderError ? 'error' : 'ok')
}

/** Puts the entry `id`, now at `index`, back to `top` below the top of `element`. */
async function keepPlace(element: HTMLElement, index: number, id: number, top: number) {
  table.value?.scrollToIndex(index, 'start')
  await nextTick()
  // It goes by the heights it knows: correct that by where the row is, before it is
  // painted, and again while the rows above it are measured.
  for (let frames = 0; frames < 4; frames++) {
    const row = element.querySelector(`[data-entry="${id}"]`)
    if (row) {
      element.scrollTop +=
        row.getBoundingClientRect().top - element.getBoundingClientRect().top - top
    }
    await frame()
  }
}
</script>

<template>
  <div
    ref="root"
    class="position-relative"
  >
    <v-data-table-virtual
      ref="table"
      :headers="columns"
      :items="log.rows"
      item-value="id"
      :row-props="rowProps"
      :height="height"
      :loading="log.loading"
      :aria-busy="log.loading || undefined"
      :hide-no-data="log.loads === 0 || log.reach === 'more'"
      disable-sort
      fixed-header
    >
      <template #caption>
        <caption class="d-sr-only">
          {{
            caption
          }}
        </caption>
      </template>
      <!-- Above the entries and inside what scrolls. Not in `body.prepend`, which stays
           with the rows drawn; not a `thead`, which would stick with the header. -->
      <template #thead>
        <tbody ref="before">
          <tr v-if="settled && log.rows.length > 0 && log.reach !== 'more'">
            <td
              :colspan="columns.length"
              class="text-center text-medium-emphasis"
            >
              {{
                log.reach === 'start'
                  ? $t('app.log.start')
                  : $t('app.log.limit', { count: log.rows.length })
              }}
            </td>
          </tr>
          <tr v-else-if="settled && log.reach === 'more'">
            <td :colspan="columns.length">
              <!-- The table scrolls, not this, so its trigger may reach out of it: `margin`
                   below the top, for the entries to be there before the user is. -->
              <v-infinite-scroll
                :key="log.loads"
                side="start"
                margin="400"
                class="overflow-visible"
                @load="loadOlder"
              >
                <!-- With nothing between its two ends Vuetify's CSS takes this one for the
                     other, and `margin` moves the trigger up, out of reach. -->
                <div />
                <template #error="{ props: retry }">
                  <span class="d-flex flex-wrap align-center justify-center ga-2">
                    {{ render(log.olderError) }}
                    <v-btn
                      size="small"
                      variant="tonal"
                      v-bind="retry"
                      :text="$t('app.log.retry')"
                    />
                  </span>
                </template>
              </v-infinite-scroll>
            </td>
          </tr>
        </tbody>
      </template>
      <template #item.time="{ item: row }">
        {{ Number.isNaN(row.time) ? '–' : formatDateTime(row.time) }}
      </template>
      <template #item.severity="{ item: row }">
        <v-status-chip v-if="row.severity">{{ row.severity }}</v-status-chip>
      </template>
      <template #tfoot>
        <tfoot>
          <tr v-intersect="(inView: boolean) => (atEnd = inView)">
            <td
              :colspan="columns.length"
              class="h-auto"
            />
          </tr>
        </tfoot>
      </template>
      <template
        v-if="log.rows.length === 0"
        #loading
      >
        <v-skeleton-loader type="table-row@5" />
      </template>
      <template #no-data>
        <v-no-matches
          :text="log.reach === 'limit' ? $t('app.log.limit_empty') : $t('app.log.no_matches')"
        />
      </template>
    </v-data-table-virtual>
    <div class="position-absolute bottom-0 right-0 me-6 mb-4">
      <!-- Around the button, not its icon: the button's overflow would clip the count.
           Not Vuetify's live region: it would be read out again for each round. -->
      <v-badge
        :model-value="hasNews && !log.behind"
        :content="unseen"
        max="99"
        color="error"
        aria-live="off"
        role="presentation"
      >
        <v-fab
          :active="hasNews"
          color="primary"
          density="default"
          icon
          @click="showNewest"
        >
          <v-icon :icon="mdiArrowDown" />
          <!-- Not `aria-label`: v-fab would put it on the element around its button. -->
          <span class="d-sr-only">{{ newsLabel }}</span>
        </v-fab>
      </v-badge>
    </div>
    <div
      class="d-sr-only"
      role="status"
    >
      {{ announcement }}
    </div>
  </div>
</template>
