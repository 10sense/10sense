<script setup lang="ts">
import DetailForm from '../DetailForm.vue'
import type { RecordFormFrame } from './recordForm'

/**
 * The drawer of a record's form (`useRecordForm`): the record loads, its
 * fields show in the default slot once the draft is there, Save stays
 * disabled while a check fails or the firewall's answer to a change is due.
 */
defineProps<{
  form: RecordFormFrame
  title: string
  /** The record can be looked at and not saved, e.g. one that the firewall keeps outside its configuration. */
  readOnly?: boolean
  /** Save's texts, when the form does more than save (see `DetailForm`). */
  saveLabel?: string
  savingLabel?: string
}>()
defineSlots<{ default(): unknown }>()
</script>

<template>
  <DetailForm
    skeleton
    :title="title"
    :close-to="form.closeTo"
    :form-id="form.id('form')"
    :editor="form.editor"
    :read-only="readOnly"
    :save-label="saveLabel"
    :saving-label="savingLabel"
    :save-disabled="form.invalid || form.pending"
    :save-hint="form.invalid ? $t('app.form.invalid_hint') : undefined"
    @submit="form.save"
  >
    <!-- draft is null for a moment after the record has loaded. -->
    <slot v-if="form.draft" />
  </DetailForm>
</template>
