<script setup lang="ts">
import { computed, onMounted } from 'vue'
import { useTranslation } from 'i18next-vue'
import LoadErrorNotice from '@/features/app/components/LoadErrorNotice.vue'
import { formatNumber } from '@/lib/format'
import { useAliasesStore } from '../stores/aliases'

/**
 * How full pf's tables are: the entries of all aliases against the firewall's
 * maximum, as upstream's bar next to the service controls. Over half full it
 * turns to a warning, as upstream's turns orange. When it did not load, why.
 */
const { tableSize } = useAliasesStore()
const { t } = useTranslation()
onMounted(() => void tableSize.load())

const percent = computed(() => {
  const size = tableSize.data
  return size && size.size > 0 ? Math.round((100 * size.used) / size.size) : 0
})
const text = computed(() =>
  tableSize.data
    ? t('firewall.aliases.table_size.text', {
        percent: percent.value,
        used: formatNumber(tableSize.data.used),
        size: formatNumber(tableSize.data.size),
      })
    : ''
)
</script>

<template>
  <LoadErrorNotice :error="tableSize.error">
    <div
      v-if="tableSize.data"
      class="d-flex align-center ga-3 mb-3"
    >
      <span
        id="firewall-aliases-table-size"
        class="text-body-small text-medium-emphasis text-no-wrap"
        >{{ $t('firewall.aliases.table_size.label') }}</span
      >
      <v-progress-linear
        :model-value="percent"
        :color="percent > 50 ? 'warning' : 'success'"
        rounded
        aria-labelledby="firewall-aliases-table-size"
        :aria-valuetext="text"
      />
      <span class="text-body-small text-no-wrap">{{ text }}</span>
    </div>
  </LoadErrorNotice>
</template>
