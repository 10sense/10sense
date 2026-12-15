<script setup lang="ts">
import TextFilter from '@/features/app/components/panel/TextFilter.vue'
import { usePrivilegeFilterStore } from '../stores/privilegeFilter'
import { usePrivilegesStore } from '../stores/privileges'

const privileges = usePrivilegesStore()
const filter = usePrivilegeFilterStore()
</script>

<template>
  <TextFilter
    v-model="filter.text"
    :title="$t('settings.users.privileges.filter.title')"
    :label="$t('settings.users.privileges.filter.label')"
    :count="privileges.isLoaded ? filter.filtered.length : undefined"
  />
</template>
