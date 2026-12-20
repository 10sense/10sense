<script setup lang="ts">
import { computed } from 'vue'
import { useTranslation } from 'i18next-vue'
import { mdiArrowLeft, mdiArrowRight } from '@mdi/js'

/** A packet's or a state's direction, as upstream's arrow: in points right, anything else is out. */
const props = defineProps<{ dir: string }>()
const { t } = useTranslation()
const inbound = computed(() => props.dir === 'in')
</script>

<template>
  <v-icon
    :icon="inbound ? mdiArrowRight : mdiArrowLeft"
    size="small"
    :aria-label="inbound ? t('firewall.direction.in') : t('firewall.direction.out')"
    aria-hidden="false"
  />
</template>
