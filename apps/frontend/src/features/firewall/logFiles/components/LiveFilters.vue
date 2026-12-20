<script setup lang="ts">
import { computed, ref } from 'vue'
import { useTranslation } from 'i18next-vue'
import { mdiFilterPlus } from '@mdi/js'
import FilterBar from '@/features/app/components/filter/FilterBar.vue'
import FilterField from '@/features/app/components/filter/FilterField.vue'
import OptionSelect from '@/features/app/components/form/OptionSelect.vue'
import {
  filterFields,
  filterText,
  operators,
  type FilterField as Field,
  type LiveFilter,
  type Operator,
} from '../liveFilter'

/**
 * Upstream's filter builder of the Live View: a field, how to compare and a
 * value make a filter; the filters show as chips, each removed with its ×.
 * The entries pass all of them, or with `any` one of them.
 */
const props = defineProps<{
  /** Interface descriptions by device: an interface is chosen, not typed. */
  interfaces: Readonly<Record<string, string>>
}>()
const filters = defineModel<LiveFilter[]>('filters', { required: true })
const any = defineModel<boolean>('any', { required: true })

const { t } = useTranslation()
const id = 'firewall-live-filter'

const field = ref<Field>('action')
const operator = ref<Operator>('~')
const value = ref('')

const fieldOptions = computed(() =>
  filterFields.map((name) => ({ value: name, label: t(`firewall.log_files.live.fields.${name}`) }))
)
const operatorOptions = computed(() =>
  operators.map((name) => ({ value: name, label: t(`firewall.log_files.live.operators.${name}`) }))
)
const interfaceOptions = computed(() =>
  Object.entries(props.interfaces).map(([device, name]) => ({ value: device, label: name }))
)
const choosingInterface = computed(() => field.value === 'interface')

/** What a chip says of its value: an interface's description, else the value. */
const shown = ({ field, value }: LiveFilter) =>
  field === 'interface' ? (props.interfaces[value] ?? value) : value
const chipText = (filter: LiveFilter) =>
  t('firewall.log_files.live.filter_chip', {
    field: t(`firewall.log_files.live.fields.${filter.field}`),
    operator: t(`firewall.log_files.live.operators.${filter.operator}`),
    value: shown(filter),
  })

function add() {
  const text = value.value.trim()
  if (!text) return
  const filter = { field: field.value, operator: operator.value, value: text }
  // The same filter twice changes nothing.
  if (!filters.value.some((f) => filterText(f) === filterText(filter)))
    filters.value = [...filters.value, filter]
  value.value = ''
}

function remove(filter: LiveFilter) {
  filters.value = filters.value.filter((f) => f !== filter)
}

function pickField(name: string) {
  field.value = name as Field
  // An interface is picked from the list: the first, until another is.
  value.value = name === 'interface' ? (interfaceOptions.value[0]?.value ?? '') : ''
}
</script>

<template>
  <section :aria-label="$t('firewall.log_files.live.filters')">
    <FilterBar>
      <FilterField
        :id="`${id}-field`"
        :label="$t('firewall.log_files.live.field')"
      >
        <OptionSelect
          :id="`${id}-field`"
          :model-value="field"
          :options="fieldOptions"
          @update:model-value="pickField"
        />
      </FilterField>
      <FilterField
        :id="`${id}-operator`"
        :label="$t('firewall.log_files.live.operator')"
      >
        <OptionSelect
          :id="`${id}-operator`"
          :model-value="operator"
          :options="operatorOptions"
          small
          @update:model-value="(name) => (operator = name as Operator)"
        />
      </FilterField>
      <FilterField
        :id="`${id}-value`"
        :label="$t('firewall.log_files.live.value')"
      >
        <OptionSelect
          v-if="choosingInterface"
          :id="`${id}-value`"
          v-model="value"
          :options="interfaceOptions"
        />
        <v-text-field
          v-else
          :id="`${id}-value`"
          v-model="value"
          hide-details
          @keydown.enter.prevent="add"
        />
      </FilterField>
      <v-btn
        :prepend-icon="mdiFilterPlus"
        :disabled="!value.trim()"
        :text="$t('firewall.log_files.live.add_filter')"
        @click="add"
      />
      <template #end>
        <v-switch
          id="firewall-live-any"
          v-model="any"
          hide-details
          :label="$t('firewall.log_files.live.any')"
        />
      </template>
    </FilterBar>
    <div
      v-if="filters.length > 0"
      class="d-flex flex-wrap align-center ga-2 mb-3"
      role="list"
      :aria-label="$t('firewall.log_files.live.active_filters')"
    >
      <v-chip
        v-for="filter in filters"
        :key="filterText(filter)"
        role="listitem"
        closable
        :close-label="$t('firewall.log_files.live.remove_filter', { filter: chipText(filter) })"
        @click:close="remove(filter)"
      >
        {{ chipText(filter) }}
      </v-chip>
    </div>
  </section>
</template>
