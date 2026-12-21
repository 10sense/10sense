<script setup lang="ts">
import { computed } from 'vue'
import { useTranslation } from 'i18next-vue'
import RecordRemoval from '@/features/app/components/record/RecordRemoval.vue'
import { usePppListStore } from '../stores/ppps'

/**
 * Removes a link or a modem. One that an interface is assigned to stays: the
 * firewall refuses, and so does the button.
 */
const props = defineProps<{
  id: string
  /** The interface on it, e.g. wan; null when none is. */
  assigned: string | null
  /** The element's id. */
  elementId: string
}>()
const emit = defineEmits<{ confirm: [] }>()

const { t } = useTranslation()
const { removal } = usePppListStore()
const message = computed(() =>
  props.assigned
    ? t('interfaces.ppp.remove.assigned', { name: props.assigned })
    : t('interfaces.ppp.remove.message')
)
</script>

<template>
  <RecordRemoval
    :id="elementId"
    :action="removal"
    :title="t('interfaces.ppp.remove.title', { name: id })"
    :message="message"
    :label="t('interfaces.ppp.remove.label')"
    :disabled="!!assigned"
    @confirm="emit('confirm')"
  />
</template>
