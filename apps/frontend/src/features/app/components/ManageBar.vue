<script setup lang="ts">
/**
 * Footer of a list with a manage mode. Idle: a "Manage" link. Managing: the
 * bulk actions (slot, shown once rows are selected) and "Done".
 */
defineProps<{ managing: boolean; selectedCount: number }>()
const emit = defineEmits<{ manage: []; done: [] }>()
</script>

<template>
  <div class="manage-bar d-flex align-items-center gap-3 py-2">
    <v-btn
      v-if="!managing"
      variant="text"
      size="small"
      class="p-0"
      @click="emit('manage')"
    >
      {{ $t('common.manage') }}
    </v-btn>
    <template v-else>
      <slot
        v-if="selectedCount > 0"
        name="actions"
      />
      <v-btn
        variant="text"
        size="small"
        class="p-0"
        :class="{ 'ms-3': selectedCount > 0 }"
        @click="emit('done')"
      >
        {{ $t('common.done') }}
      </v-btn>
    </template>
    <span
      class="visually-hidden"
      role="status"
      >{{ managing ? $t('app.manage.selected', { count: selectedCount }) : '' }}</span
    >
  </div>
</template>
