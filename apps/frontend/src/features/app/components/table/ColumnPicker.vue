<script setup lang="ts">
import { BDropdown, BDropdownForm, BFormCheckbox } from 'bootstrap-vue-next'
import { mdiFormatListBulleted, mdiUndo } from '@mdi/js'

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
      <v-icon
        :icon="mdiFormatListBulleted"
        aria-hidden="true"
      />
      <span class="visually-hidden">{{ $t('common.columns') }}</span>
    </template>
    <BDropdownForm>
      <v-btn
        class="w-100 text-nowrap mb-2"
        variant="outlined"
        size="small"
        :disabled="isDefault"
        @click="emit('reset')"
      >
        <v-icon
          :icon="mdiUndo"
          class="me-2"
          aria-hidden="true"
        />{{ $t('common.reset_columns') }}
      </v-btn>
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
