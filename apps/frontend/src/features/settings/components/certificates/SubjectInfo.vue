<script setup lang="ts">
import { computed } from 'vue'
import { useFieldText } from '@/features/app/composables/useFieldText'
import InfoList from '../common/InfoList.vue'
import SettingsCard from '@/features/app/components/SettingsCard.vue'
import type { SubjectForm, TextBase } from '../../stores/certificates/subject'

/**
 * The subject of an authority or certificate that exists, read-only, as a card of
 * a drawer. `extra` adds items after the common ones, such as the alternative
 * names of a certificate.
 *
 * Its texts are `<textBase>.fields.<field>.label` and `<textBase>.sections.subject`.
 */
const props = defineProps<{
  textBase: TextBase
  subject: SubjectForm
  extra?: [label: string, value: string][]
}>()

// The base never changes.
const text = useFieldText(props.textBase)

const items = computed((): [string, string][] => [
  [text.label('commonname'), props.subject.commonname],
  [text.label('country'), props.subject.country],
  [text.label('state'), props.subject.state],
  [text.label('city'), props.subject.city],
  [text.label('organization'), props.subject.organization],
  [text.label('organizationalunit'), props.subject.organizationalunit],
  [text.label('email'), props.subject.email],
  ...(props.extra ?? []),
])
</script>

<template>
  <SettingsCard :title="text.section('subject')">
    <template #info>
      <InfoList :items="items" />
    </template>
  </SettingsCard>
</template>
