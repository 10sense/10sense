<script setup lang="ts">
import { computed } from 'vue'
import FactItem from '@/features/app/components/facts/FactItem.vue'
import FactList from '@/features/app/components/facts/FactList.vue'
import TextAreaField from '@/features/app/components/form/TextAreaField.vue'
import SectionCard from '@/features/app/components/SectionCard.vue'
import type { TextBinding } from '@/features/app/components/form/fieldBinding'

/**
 * The Audit section of a rule's drawer (upstream's dialogs): who created and
 * last changed the rule, when and how, as the firewall recorded it, and the
 * note, which is the user's. A new rule has no record yet.
 */
const props = defineProps<{
  /** The audit fields of the rule as loaded (`ruleOptions`). */
  record: Readonly<Record<string, unknown>> | undefined
  note: TextBinding
}>()

const events = computed(() =>
  (['created', 'updated'] as const).flatMap((event) => {
    const field = (name: string) => String(props.record?.[`audit.${event}.${name}`] ?? '')
    const time = field('time')
    return time
      ? [{ event, time, username: field('username'), description: field('description') }]
      : []
  })
)
</script>

<template>
  <SectionCard :title="$t('firewall.rule_list.audit.title')">
    <FactList
      v-if="events.length > 0"
      class="mb-4"
    >
      <template
        v-for="{ event, time, username, description } in events"
        :key="event"
      >
        <FactItem :label="$t(`firewall.rule_list.audit.${event}`)">{{ time }}</FactItem>
        <FactItem
          :label="$t('firewall.rule_list.audit.username')"
          :empty="!username"
          >{{ username }}</FactItem
        >
        <FactItem
          :label="$t('firewall.rule_list.audit.description')"
          :empty="!description"
          wide
          >{{ description }}</FactItem
        >
      </template>
    </FactList>
    <TextAreaField
      v-bind="note"
      :rows="2"
    />
  </SectionCard>
</template>
