<script setup lang="ts">
import { computed, ref, useId } from 'vue'
import DangerZoneSection from '@/features/app/components/DangerZoneSection.vue'
import CheckField from '@/features/app/components/form/CheckField.vue'
import TextAreaField from '@/features/app/components/form/TextAreaField.vue'
import TextField from '@/features/app/components/form/TextField.vue'
import FieldFrame from '@/features/app/components/form/FieldFrame.vue'
import MockActions from './MockActions.vue'
import MockMultiSelect from './MockMultiSelect.vue'
import MockNotice from './MockNotice.vue'
import MockSelect from './MockSelect.vue'
import type { MockCard, MockFormField } from '../types'

/**
 * One card of sample content: a notice, read-only values, fields, output, a
 * static component and buttons, in that order. Edits stay in this component
 * and are not saved. A card with fields is a fieldset; one without is a
 * section named by its heading.
 */
const props = defineProps<{ card: MockCard; advanced?: boolean }>()
const id = useId()

type Kind = 'check' | 'select' | 'multiple' | 'textarea' | 'tokens' | 'password' | 'text'

function kind({ value }: MockFormField): Kind {
  if (typeof value === 'boolean') return 'check'
  if (Array.isArray(value)) return 'select'
  if (typeof value === 'string') return 'text'
  if ('textarea' in value) return 'textarea'
  if ('tokens' in value) return 'tokens'
  if ('password' in value) return 'password'
  return Array.isArray(value.selected) ? 'multiple' : 'select'
}

function options({ value }: MockFormField): string[] {
  if (Array.isArray(value)) return value
  if (typeof value === 'object' && 'options' in value) return value.options
  return []
}

function initial({ value }: MockFormField): string | boolean | string[] {
  if (Array.isArray(value)) return value[0] ?? ''
  if (typeof value !== 'object') return value
  if ('textarea' in value) return value.textarea
  if ('tokens' in value) return [...value.tokens]
  if ('password' in value) return value.password
  return Array.isArray(value.selected) ? [...value.selected] : value.selected
}

const source = (props.card.fields ?? []).map(
  (field): MockFormField =>
    Array.isArray(field)
      ? { key: field[0], label: field[0], value: field[1], help: field[2] }
      : field
)
const fields = source.map((field, i) => ({
  ...field,
  id: `${id}-${i}`,
  kind: kind(field),
  // Upstream's main on/off field of a record or service is a switch.
  switch: ['enabled', 'enable', 'general.enabled'].includes(field.key),
  choices: options(field),
}))
const values = ref(source.map(initial))
const isShown = (field: MockFormField) => props.advanced || !field.advanced

const isFieldset = computed(() => fields.length > 0)
const headingId = `${id}-title`
const outputId = `${id}-output`
</script>

<template>
  <component
    :is="card.danger ? DangerZoneSection : isFieldset ? 'fieldset' : 'section'"
    :class="{ 'border rounded pa-4 mb-3': !card.danger }"
    :aria-labelledby="isFieldset ? undefined : headingId"
  >
    <!-- Floated, so that it sits in the frame, not on its border. -->
    <legend
      v-if="isFieldset"
      class="float-left w-100 text-body-large font-weight-semibold mb-3"
    >
      {{ card.title }}
    </legend>
    <h2
      v-else
      :id="headingId"
      class="text-body-large font-weight-semibold mb-3"
    >
      {{ card.title }}
    </h2>
    <p
      v-if="card.description"
      class="text-body-small text-medium-emphasis"
    >
      {{ card.description }}
    </p>
    <MockNotice
      v-if="card.notice"
      :notice="card.notice"
    />

    <dl
      v-if="card.info"
      class="ma-0"
    >
      <template
        v-for="[label, value] in card.info"
        :key="label"
      >
        <dt class="text-body-small font-weight-regular text-medium-emphasis">{{ label }}</dt>
        <dd class="mb-2 text-break">{{ value }}</dd>
      </template>
    </dl>

    <!-- v-show, so that an advanced field keeps its value while it is hidden. -->
    <div
      v-for="(field, i) in fields"
      v-show="isShown(field)"
      :key="field.id"
    >
      <CheckField
        v-if="field.kind === 'check'"
        :id="field.id"
        v-model="values[i] as boolean"
        :label="field.label"
        :help="field.help"
        :switch="field.switch"
      />
      <FieldFrame
        v-else-if="field.kind === 'select'"
        :id="field.id"
        v-slot="{ describedBy }"
        :label="field.label"
        :help="field.help"
      >
        <MockSelect
          :id="field.id"
          v-model="values[i] as string"
          :options="field.choices"
          :aria-describedby="describedBy"
        />
      </FieldFrame>
      <TextAreaField
        v-else-if="field.kind === 'textarea'"
        :id="field.id"
        v-model="values[i] as string"
        :label="field.label"
        :help="field.help"
        :placeholder="field.placeholder"
        :rows="6"
        monospace
      />
      <FieldFrame
        v-else-if="field.kind === 'multiple' || field.kind === 'tokens'"
        :id="field.id"
        v-slot="{ describedBy }"
        :label="field.label"
        :help="field.help"
      >
        <MockMultiSelect
          :id="field.id"
          v-model="values[i] as string[]"
          :options="field.kind === 'multiple' ? field.choices : undefined"
          :placeholder="field.placeholder"
          :aria-describedby="describedBy"
        />
      </FieldFrame>
      <TextField
        v-else
        :id="field.id"
        v-model="values[i] as string"
        :type="field.kind === 'password' ? 'password' : 'text'"
        :label="field.label"
        :help="field.help"
        :placeholder="field.placeholder"
        :readonly="field.readonly"
      />
    </div>

    <v-table
      v-if="card.table"
      class="mb-3"
    >
      <caption class="d-sr-only">
        {{
          card.title
        }}
      </caption>
      <thead>
        <tr>
          <th
            v-for="label in card.table.columns"
            :key="label"
            scope="col"
          >
            {{ label }}
          </th>
        </tr>
      </thead>
      <tbody>
        <tr
          v-for="row in card.table.rows"
          :key="row.join('|')"
        >
          <td
            v-for="(value, i) in row"
            :key="i"
          >
            {{ value }}
          </td>
        </tr>
      </tbody>
    </v-table>

    <!-- Scrollable, so it is focusable for keyboard users and named. -->
    <pre
      v-if="card.output !== undefined"
      :id="outputId"
      class="text-pre overflow-auto mock-output text-body-small bg-surface-light border rounded pa-2 mb-3"
      tabindex="0"
      :aria-label="card.title"
      >{{ card.output }}</pre
    >

    <component
      :is="card.component"
      v-if="card.component"
    />

    <MockActions
      v-if="card.actions"
      :actions="card.actions"
      :danger="card.danger"
    />
  </component>
</template>

<style scoped>
/* CSS kept, as asked in review: a height belongs here, not in a prop. */
.mock-output {
  max-height: 16rem;
}
</style>
