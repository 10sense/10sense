<script setup lang="ts">
import { computed } from 'vue'
import RequiredMark from '@/features/app/components/form/RequiredMark.vue'
import type { Region } from '../stores/aliasLookups'

/**
 * The countries of a GeoIP alias, by region, as upstream picks them: one list
 * per region, each with all or none of its countries at once and how many are
 * chosen. The model holds country codes; codes of no region stay as they are.
 */
const props = defineProps<{
  id: string
  label: string
  regions: Region[]
  required?: boolean
  error?: string
}>()
const model = defineModel<string[]>({ required: true })

const codesOf = (region: Region) => region.countries.map(({ value }) => value)
const chosenIn = (region: Region) => model.value.filter((code) => codesOf(region).includes(code))
const regionId = (region: Region) => `${props.id}-${region.name.toLowerCase()}`

function set(region: Region, codes: string[]) {
  const others = model.value.filter((code) => !codesOf(region).includes(code))
  model.value = [...others, ...codes]
}

const describedBy = computed(() => (props.error ? `${props.id}-error` : undefined))
</script>

<template>
  <fieldset
    :id="id"
    class="field"
    tabindex="-1"
    :aria-describedby="describedBy"
    :aria-invalid="error && regions.length === 0 ? 'true' : undefined"
  >
    <legend class="field-label mb-1">
      {{ label
      }}<RequiredMark
        v-if="required"
        :filled="model.length > 0"
      />
    </legend>
    <div
      v-for="region in regions"
      :key="region.name"
      class="mb-3"
    >
      <div class="d-flex align-center flex-wrap ga-2 mb-1">
        <label
          :for="regionId(region)"
          class="text-body-medium"
          >{{ region.name }}</label
        >
        <span
          v-if="chosenIn(region).length > 0"
          class="text-body-small text-medium-emphasis"
          >{{
            $t('firewall.aliases.countries.chosen', {
              count: chosenIn(region).length,
              total: region.countries.length,
            })
          }}</span
        >
        <v-spacer />
        <v-btn
          variant="text"
          size="small"
          :aria-label="$t('firewall.aliases.countries.all_in', { region: region.name })"
          @click="set(region, codesOf(region))"
        >
          {{ $t('firewall.aliases.countries.all') }}
        </v-btn>
        <v-btn
          variant="text"
          size="small"
          :disabled="chosenIn(region).length === 0"
          :aria-label="$t('firewall.aliases.countries.none_in', { region: region.name })"
          @click="set(region, [])"
        >
          {{ $t('firewall.aliases.countries.none') }}
        </v-btn>
      </div>
      <!-- Escape closes the list, not the drawer around it. -->
      <div @keydown.esc.stop>
        <v-autocomplete
          :id="regionId(region)"
          :model-value="chosenIn(region)"
          :items="region.countries"
          item-title="label"
          item-value="value"
          :placeholder="$t('app.multiselect.select')"
          :no-data-text="$t('app.multiselect.no_matches')"
          :error="!!error"
          :aria-invalid="error ? 'true' : undefined"
          multiple
          chips
          hide-details
          @update:model-value="set(region, $event)"
        >
          <template #chip="{ props: chipProps, internalItem: item }">
            <v-chip
              v-bind="chipProps"
              :close-label="$t('app.multiselect.remove', { value: item.title })"
              closable
            />
          </template>
        </v-autocomplete>
      </div>
    </div>
    <div
      :id="`${id}-error`"
      class="field-message text-error"
    >
      {{ error || '\u00a0' }}
    </div>
  </fieldset>
</template>
