<script setup lang="ts">
import { BButton, BDropdown, BDropdownForm, BFormCheckbox } from 'bootstrap-vue-next'
import { FontAwesomeIcon } from '@fortawesome/vue-fontawesome'
import { faArrowRotateLeft, faListUl } from '@fortawesome/free-solid-svg-icons'

/** An icon button with a menu that chooses the columns a table shows. */
defineProps<{
  columns: { id: string; label: string; shown: boolean }[]
  /** The columns shown are the default ones: there is nothing to reset. */
  isDefault: boolean
}>()
const emit = defineEmits<{ toggle: [id: string, shown: boolean]; reset: [] }>()
</script>

<template>
  <BDropdown
    size="sm"
    variant="outline-secondary"
    auto-close="outside"
    placement="bottom-end"
    :title="$t('common.columns')"
  >
    <template #button-content>
      <FontAwesomeIcon
        :icon="faListUl"
        aria-hidden="true"
      />
      <span class="visually-hidden">{{ $t('common.columns') }}</span>
    </template>
    <BDropdownForm>
      <BButton
        class="w-100 text-nowrap mb-2"
        variant="outline-secondary"
        size="sm"
        :disabled="isDefault"
        @click="emit('reset')"
      >
        <FontAwesomeIcon
          :icon="faArrowRotateLeft"
          class="me-2"
          aria-hidden="true"
        />{{ $t('common.reset_columns') }}
      </BButton>
      <BFormCheckbox
        v-for="column in columns"
        :key="column.id"
        class="text-nowrap"
        :model-value="column.shown"
        @update:model-value="emit('toggle', column.id, Boolean($event))"
      >
        {{ column.label }}
      </BFormCheckbox>
    </BDropdownForm>
  </BDropdown>
</template>
