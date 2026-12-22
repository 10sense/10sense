<script setup lang="ts">
import { computed } from 'vue'
import { useTranslation } from 'i18next-vue'
import AppDialog from '@/features/app/components/AppDialog.vue'
import { useDashboardStore } from '../stores/dashboardStore'
import { widgetTypes } from '../widgets/registry'

/**
 * Upstream's "Add Widget": the types the user may place and 10sense draws,
 * less those placed already, unless the type may be placed more than once
 * (then with how many are placed).
 */
const open = defineModel<boolean>({ required: true })

const { t } = useTranslation()
const store = useDashboardStore()

const choices = computed(() =>
  [...store.modules.values()]
    .filter((module) => widgetTypes[module.id])
    .map((module) => {
      const count = store.instances.filter((item) => item.type === module.id).length
      return {
        id: module.id,
        title: t(widgetTypes[module.id]!.titleKey),
        count,
        multiple: module.multiple,
      }
    })
    .filter(({ count, multiple }) => multiple || count === 0)
    .sort((a, b) => a.title.localeCompare(b.title))
)

function add(type: string) {
  store.add(type)
  open.value = false
}
</script>

<template>
  <AppDialog
    v-model="open"
    :title="$t('dashboard.add.title')"
  >
    <p
      v-if="choices.length === 0"
      class="mb-0"
    >
      {{ $t('dashboard.add.none') }}
    </p>
    <v-list
      v-else
      density="compact"
    >
      <v-list-item
        v-for="choice in choices"
        :key="choice.id"
        :title="choice.count ? `${choice.title} (${choice.count})` : choice.title"
        @click="add(choice.id)"
      />
    </v-list>
  </AppDialog>
</template>
