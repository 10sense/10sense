<script setup lang="ts">
import { computed, shallowRef, watch } from 'vue'
import { useTranslation } from 'i18next-vue'
import { formatDateTime } from '@/lib/format'
import { severities, severityClass } from '@/features/app/components/log/severities'
import { toEntry, type LogEntry } from '@/features/app/stores/logStore'
import { LogEventSchema } from '@shared/zod/diagnostics/log.dto'
import WidgetFrame from '../components/WidgetFrame.vue'
import { useWidgetStream } from '../composables/useWidgetPoll'
import type { WidgetProps } from './tile'
import { DEFAULT_LOG_SCOPE, logSources, severityFilter } from './logSources'
import { readOption } from './options'
import { liveLogOptions } from './schemas'

/**
 * LiveLog.js: the newest lines of one log, as severe as the threshold or
 * more and matching the search, newest first, from the log's live stream.
 */
const props = defineProps<WidgetProps>()
const { t } = useTranslation()

const source = computed(
  () =>
    logSources.find(({ scope }) => scope === props.config.source) ??
    logSources.find(({ scope }) => scope === DEFAULT_LOG_SCOPE)!
)
const severity = computed(() => {
  const value = String(readOption(liveLogOptions.severity, props.config.severity))
  return (severities as readonly string[]).includes(value) ? value : liveLogOptions.severity.default
})
const lineCount = computed(
  () => Number(readOption(liveLogOptions.lineCount, props.config.lineCount)) || 25
)
const search = computed(() =>
  String(readOption(liveLogOptions.searchFilter, props.config.searchFilter))
)

const entries = shallowRef<LogEntry[]>([])
// The stream numbers its recent lines from the end of the file, and its new
// ones not at all alike: each line shown gets its own key instead.
let shown = 0
/** Whether the stream answered for these options: its recent lines, or a keepalive. */
const answered = shallowRef(false)
watch([source, severity, lineCount, search], () => (answered.value = false))

const { failed, ended, paused } = useWidgetStream(
  '/diagnostics/log/{module}/{scope}/{action}',
  (data) => {
    answered.value = true
    // A keepalive.
    if (!data) return
    const entry = toEntry(LogEventSchema.parse(JSON.parse(data)), ++shown)
    entries.value = [entry, ...entries.value].slice(0, lineCount.value)
  },
  {
    request: () => ({
      params: { module: 'core', scope: source.value.scope, action: 'live' },
      // The stream sends the last `offset` matching lines first.
      query: {
        offset: String(lineCount.value),
        searchPhrase: search.value,
        severity: severityFilter(severity.value),
      },
    }),
    mayBeEmpty: true,
    // The stream sends its recent lines again each time it opens.
    onOpen: () => (entries.value = []),
  }
)

const sourceName = computed(() => t(`dashboard.live_log.sources.${source.value.scope}`))
const link = computed(() => ('to' in source.value ? source.value.to : null))
</script>

<template>
  <WidgetFrame
    :error="failed ? 'failed' : null"
    :loaded="answered || ended || failed"
    :paused="paused"
    :link="link"
  >
    <p class="text-body-small text-medium-emphasis mb-2">
      {{
        $t('dashboard.live_log.summary', {
          source: sourceName,
          severity,
          count: lineCount,
        })
      }}<template v-if="search"> · {{ $t('dashboard.live_log.filtered', { search }) }}</template>
    </p>
    <p
      v-if="entries.length === 0"
      class="mb-0"
    >
      {{ $t('dashboard.live_log.empty') }}
    </p>
    <v-table
      v-else
      density="compact"
      class="mb-0"
    >
      <caption class="d-sr-only">
        {{
          sourceName
        }}
      </caption>
      <tbody>
        <tr
          v-for="entry in entries"
          :key="entry.id"
        >
          <td class="py-1">
            <div class="d-flex flex-wrap align-center ga-2 text-body-small text-medium-emphasis">
              <span>{{ Number.isNaN(entry.time) ? '–' : formatDateTime(entry.time) }}</span>
              <v-status-chip :class="severityClass(entry.severity)">{{
                entry.severity
              }}</v-status-chip>
              <span>{{ entry.process }}</span>
            </div>
            <div class="text-mono text-break text-body-small">{{ entry.message }}</div>
          </td>
        </tr>
      </tbody>
    </v-table>
  </WidgetFrame>
</template>
