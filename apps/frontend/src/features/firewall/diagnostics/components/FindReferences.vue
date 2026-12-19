<script setup lang="ts">
import { ref, watch } from 'vue'
import { mdiMagnify } from '@mdi/js'
import ActionError from '@/features/app/components/ActionError.vue'
import AppDialog from '@/features/app/components/AppDialog.vue'
import { useAliasTablesStore } from '../stores/aliasTables'

/**
 * Upstream's Find references: the tables that hold an address. Picking one
 * closes the dialog and shows that table (`pick`).
 */
const emit = defineEmits<{ pick: [table: string] }>()
const store = useAliasTablesStore()

const open = ref(false)
const ip = ref('')

watch(open, (isOpen) => {
  if (!isOpen) return
  ip.value = ''
  store.matches = null
})

function find() {
  const address = ip.value.trim()
  if (address) void store.references.run(address)
}

function pick(table: string) {
  open.value = false
  emit('pick', table)
}
</script>

<template>
  <AppDialog
    v-model="open"
    :title="$t('firewall.diagnostics.aliases.references.title')"
    initial-focus="#firewall-alias-references-ip"
  >
    <template #activator="{ props: activator }">
      <v-btn
        v-bind="activator"
        :prepend-icon="mdiMagnify"
      >
        {{ $t('firewall.diagnostics.aliases.references.open') }}
      </v-btn>
    </template>
    <v-form @submit.prevent="find">
      <label
        for="firewall-alias-references-ip"
        class="d-block mb-3"
        >{{ $t('firewall.diagnostics.aliases.references.label') }}</label
      >
      <v-text-field
        id="firewall-alias-references-ip"
        v-model="ip"
        autocomplete="off"
        spellcheck="false"
        hide-details
      >
        <template #append-inner>
          <v-btn
            type="submit"
            :icon="mdiMagnify"
            :loading="store.references.busy"
            :aria-label="$t('common.search')"
            variant="text"
            size="small"
          />
        </template>
      </v-text-field>
    </v-form>
    <ActionError :action="store.references" />
    <div
      role="status"
      class="mt-3"
    >
      <v-alert
        v-if="store.matches?.length === 0"
        color="info"
      >
        {{ $t('firewall.diagnostics.aliases.references.none') }}
      </v-alert>
      <v-list
        v-else-if="store.matches"
        :aria-label="$t('firewall.diagnostics.aliases.references.results')"
        border
        rounded
        density="compact"
      >
        <v-list-item
          v-for="table in store.matches"
          :key="table"
          :title="table"
          @click="pick(table)"
        />
      </v-list>
    </div>
  </AppDialog>
</template>
