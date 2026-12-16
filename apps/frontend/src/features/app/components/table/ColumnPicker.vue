<script setup lang="ts">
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
  <v-menu
    location="bottom end"
    :close-on-content-click="false"
  >
    <template #activator="{ props: activator }">
      <v-btn
        v-bind="{ ...activator, 'aria-haspopup': 'dialog' }"
        variant="outlined"
        size="small"
        :icon="mdiFormatListBulleted"
        :aria-label="$t('common.columns')"
        :title="$t('common.columns')"
      />
    </template>
    <v-card
      role="dialog"
      :aria-label="$t('common.columns')"
      class="pa-3"
    >
      <v-btn
        class="w-100 text-no-wrap mb-2"
        variant="outlined"
        size="small"
        :prepend-icon="mdiUndo"
        :disabled="isDefault"
        @click="emit('reset')"
      >
        {{ $t('common.reset_columns') }}
      </v-btn>
      <v-checkbox
        v-for="column in columns"
        :key="column.id"
        class="text-no-wrap"
        :label="column.label"
        :model-value="column.shown"
        hide-details
        @update:model-value="emit('toggle', column.id, Boolean($event))"
      />
    </v-card>
  </v-menu>
</template>
