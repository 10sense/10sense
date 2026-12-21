<script setup lang="ts">
import { computed } from 'vue'
import StatusDot from '@/features/app/components/table/StatusDot.vue'
import type { RowStatus } from '@/features/app/components/table/status'
import { formatCertificateDate } from '@/features/settings/certificates/components/certificateDate'
import { msg } from '@shared/i18n/message'
import WidgetFrame from '../components/WidgetFrame.vue'
import { useWidgetPoll } from '../composables/useWidgetPoll'
import type { WidgetProps } from './tile'
import { loadCertificates } from './data'
import { readOption } from './options'
import { certificatesOptions } from './schemas'

/**
 * Certificates.js: the authorities and certificates, the soonest to expire
 * first, red once expired and amber in their last two weeks.
 */
const props = defineProps<WidgetProps>()

/** Upstream's tickTimeout: certificates change seldom. */
const { data, error } = useWidgetPoll(loadCertificates, 180)

const DAY = 86_400_000
const WARN_DAYS = 14

// Counted afresh with each load (every 3 minutes), which is often enough for days.
const items = computed(() => {
  const now = Date.now()
  // The ids still in the trust store are the choices upstream's rule checks against.
  const choices = (data.value ?? []).map(({ id, name }) => ({ value: id, label: name }))
  const hidden = readOption(certificatesOptions.hiddenItems, props.config.hiddenItems, choices)
  const skip = new Set(Array.isArray(hidden) ? hidden : [])
  return (data.value ?? [])
    .filter((item) => !skip.has(item.id) && item.validTo !== null)
    .map((item) => {
      const days = Math.max(0, Math.ceil(((item.validTo ?? 0) * 1000 - now) / DAY))
      const status: RowStatus =
        days === 0
          ? { severity: 'danger', label: msg('dashboard.certificates.expired') }
          : {
              severity: days < WARN_DAYS ? 'warning' : 'success',
              label: msg('dashboard.certificates.valid'),
            }
      return { ...item, days, status, date: formatCertificateDate(item.validTo) }
    })
    .sort((a, b) => (a.validTo ?? 0) - (b.validTo ?? 0))
})
</script>

<template>
  <WidgetFrame
    :error="error"
    :loaded="data !== null"
  >
    <p
      v-if="items.length === 0"
      class="mb-0"
    >
      {{ $t('dashboard.certificates.empty') }}
    </p>
    <v-table
      v-else
      density="compact"
      class="mb-0"
    >
      <tbody>
        <tr
          v-for="item in items"
          :key="item.id"
        >
          <th scope="row">
            <StatusDot :status="item.status" />
            {{ item.name }}
            <div
              v-if="item.commonName"
              class="text-body-small text-medium-emphasis font-weight-regular"
            >
              {{ item.commonName }}
            </div>
          </th>
          <td class="text-body-small">
            {{
              item.days === 0
                ? $t('dashboard.certificates.expired_on', { date: item.date })
                : $t('dashboard.certificates.expires_in', { count: item.days, date: item.date })
            }}
          </td>
        </tr>
      </tbody>
    </v-table>
  </WidgetFrame>
</template>
