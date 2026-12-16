<script setup lang="ts">
import { computed, ref } from 'vue'
import ConfirmingButton from '@/features/app/components/ConfirmingButton.vue'
import CopyableLabel from '@/features/app/components/CopyableLabel.vue'
import DangerZoneSection from '@/features/app/components/DangerZoneSection.vue'
import DetailForm from '@/features/app/components/DetailForm.vue'
import CheckField from '@/features/app/components/form/CheckField.vue'
import ModelFields from '@/features/app/components/form/ModelFields.vue'
import { shownFields } from '@/features/app/components/form/shownFields'
import type { CustomFieldProps } from '@/features/app/components/form/customField'
import { useRecordDrawer } from '@/features/app/composables/useRecordDrawer'
import ActionError from '@/features/app/components/ActionError.vue'
import type { ModelField, ModelOptions, ModelValue, ModelValues } from '@/lib/modelForm'
import type { ActionSlice, EditorSlice, ModelDetail } from '@/store/slices'
import type { FieldGroup } from '../fieldGroups'

/**
 * The drawer of a record of model fields: edits the record of `id`, or adds one
 * without it. The drawer's title is what the record is ("Host override"); the
 * card leads with the record's own name, which copies to the clipboard; a new
 * one has none yet, so its card has no heading. A
 * danger zone below removes it.
 */
const props = defineProps<{
  id?: string
  editor: EditorSlice<ModelValues, ModelDetail>
  /** Takes the record's id and its name, for the messages. */
  removal: ActionSlice<[id: string, name: string]>
  closeTo: string
  /** A field's element has the id `<idPrefix>-<key>`. */
  idPrefix: string
  /** The fields' texts are `<textBase>.fields.<key>`. */
  textBase: string
  /** The fields, in one run; or `groups`. */
  fields?: readonly ModelField[]
  /**
   * The fields under subheadings, for a long form: the first group has none,
   * a group with no field to show is left out.
   */
  groups?: readonly FieldGroup[]
  /** The subheading of a group but the first. */
  groupTitle?: (id: string) => string
  /** What the record is, e.g. "Host override". */
  title: string
  /** The drawer's title without `id`, e.g. "Add host override". */
  addTitle: string
  /** The record's name, from its saved values. */
  name: (form: ModelValues) => string
  /** The keys that do not apply to the values being edited. */
  hidden?: (draft: ModelValues) => readonly string[]
  /** Fields that follow another: given the draft after `key` changed, returns it adjusted. */
  follow?: (draft: ModelValues, key: string) => ModelValues
  /**
   * The options to offer, from those the firewall gives and the record as
   * saved: e.g. fewer interfaces than the firewall would accept.
   */
  choices?: (options: ModelOptions, saved: ModelValues) => ModelOptions
  /** No heading in the card: for a record whose name is one of its first fields. */
  noHeading?: boolean
  removeTitle: string
  removeMessage: string
  removeLabel: string
}>()
defineSlots<{
  /** The control of a `custom` field (see `ModelFields`). */
  custom?(props: CustomFieldProps): unknown
  /** Below the fields, of a saved record: e.g. a link to records that belong to it. */
  related?(props: { id: string }): unknown
  /**
   * More fields, after the others in the card, for values `ModelFields` cannot
   * draw: given the draft, the options, the errors, and `update` to change it.
   */
  fields?(props: {
    draft: ModelValues
    options: ModelOptions
    errors: Record<string, string>
    update: (key: string, value: ModelValue) => void
  }): unknown
}>()

const { draft, errors, required, valid, invalid, save, closeAfter } = useRecordDrawer({
  editor: props.editor,
  id: () => props.id,
  closeTo: props.closeTo,
  skip: (): readonly string[] => hiddenKeys.value,
})

const advanced = ref(false)

const sections = computed(
  (): readonly FieldGroup[] => props.groups ?? [{ id: 'main', fields: props.fields ?? [] }]
)
const allFields = computed(() => sections.value.flatMap((group) => group.fields))
/** The groups with a field to show; the first keeps its place without a subheading. */
const shownGroups = computed(() =>
  sections.value.filter(
    (group, index) =>
      index === 0 ||
      (draft.value !== null &&
        shownFields(group.fields, {
          values: draft.value,
          errors: errors.value,
          advanced: advanced.value,
          hidden: hiddenKeys.value,
          required: required.value,
        }).length > 0)
  )
)

/** The shown groups by card: a new card at each group that asks for one. */
const cards = computed(() => {
  const shown = new Set(shownGroups.value)
  const result: FieldGroup[][] = []
  for (const group of sections.value) {
    if (result.length === 0 || group.card) result.push([])
    if (shown.has(group)) result.at(-1)?.push(group)
  }
  return result.filter((card) => card.length > 0)
})

const offered = (detail: ModelDetail) =>
  props.choices ? props.choices(detail.options, detail.form) : detail.options

/** As saved, not as edited. */
const heading = computed(() => (props.editor.detail ? props.name(props.editor.detail.form) : ''))
const hiddenKeys = computed((): readonly string[] =>
  draft.value ? (props.hidden?.(draft.value) ?? []) : []
)
/** Only when an advanced field applies to the values being edited. */
const hasAdvanced = computed(() =>
  allFields.value.some((field) => field.advanced && !hiddenKeys.value.includes(field.key))
)

function update(key: string, value: ModelValue) {
  if (!draft.value) return
  const next = { ...draft.value, [key]: value }
  draft.value = props.follow ? props.follow(next, key) : next
}

function remove(id: string) {
  void closeAfter(() => props.removal.run(id, heading.value))
}
</script>

<template>
  <DetailForm
    v-slot="{ detail }"
    skeleton
    :title="id ? title : addTitle"
    :close-to="closeTo"
    :form-id="`${idPrefix}-form`"
    :editor="editor"
    :save-disabled="invalid"
    :save-hint="$t('app.form.invalid_hint')"
    @submit="save"
  >
    <!-- draft is null for a moment after the record has loaded. -->
    <template v-if="draft">
      <section
        v-for="(card, cardIndex) in cards"
        :key="card[0]?.id"
        class="border rounded pa-4 mb-3"
      >
        <template v-if="cardIndex === 0">
          <h2
            v-if="id && heading && !noHeading"
            class="text-title-large font-weight-semibold text-break mb-3"
          >
            <CopyableLabel>{{ heading }}</CopyableLabel>
          </h2>
          <CheckField
            v-if="hasAdvanced"
            :id="`${idPrefix}-advanced`"
            v-model="advanced"
            :label="$t('services.common.advanced')"
            switch
          />
        </template>
        <template
          v-for="(group, index) in card"
          :key="group.id"
        >
          <!-- A card of its own opens with its title; the first card's first group has none. -->
          <h2
            v-if="index === 0 && cardIndex > 0"
            class="text-body-large font-weight-semibold mb-3"
          >
            {{ groupTitle?.(group.id) }}
          </h2>
          <h3
            v-else-if="index > 0"
            class="text-body-large font-weight-semibold border-t pt-3 mt-2 mb-3"
          >
            {{ groupTitle?.(group.id) }}
          </h3>
          <ModelFields
            :fields="group.fields"
            :values="draft"
            :options="offered(detail)"
            :errors="errors"
            :id-prefix="idPrefix"
            :text-base="textBase"
            :advanced="advanced"
            :hidden="hiddenKeys"
            :required="required"
            :valid="valid"
            @update="update"
          >
            <template
              v-if="$slots.custom"
              #custom="custom"
            >
              <slot
                name="custom"
                v-bind="custom"
              />
            </template>
          </ModelFields>
        </template>
        <slot
          v-if="cardIndex === cards.length - 1"
          name="fields"
          :draft="draft"
          :options="offered(detail)"
          :errors="errors"
          :update="update"
        />
      </section>

      <slot
        v-if="id"
        :id="id"
        name="related"
      />

      <DangerZoneSection
        v-if="id"
        :aria-labelledby="`${idPrefix}-danger`"
      >
        <h2
          :id="`${idPrefix}-danger`"
          class="text-body-large font-weight-semibold mb-3"
        >
          {{ $t('services.common.danger_zone') }}
        </h2>
        <ActionError :action="removal" />
        <div>
          <ConfirmingButton
            color="error"
            variant="flat"
            size="small"
            :title="removeTitle"
            :message="removeMessage"
            :confirm-label="removeLabel"
            :loading="removal.busy"
            @confirm="remove(id)"
          >
            {{ removeLabel }}
          </ConfirmingButton>
        </div>
      </DangerZoneSection>
    </template>
  </DetailForm>
</template>
