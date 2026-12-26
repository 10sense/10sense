<script setup lang="ts">
import { computed, onUnmounted, ref, toRef, watch } from 'vue'
import { useTranslation } from 'i18next-vue'
import FormDrawer from '@/features/app/components/FormDrawer.vue'
import DetailSection from './DetailSection.vue'
import RemoveButton from '@/features/app/components/RemoveButton.vue'
import CheckField from '@/features/app/components/form/CheckField.vue'
import TextAreaField from '@/features/app/components/form/TextAreaField.vue'
import TextField from '@/features/app/components/form/TextField.vue'
import { useCloseAfter } from '@/features/app/composables/useCloseAfter'
import { useFieldText } from '@/features/app/composables/useFieldText'
import { useFormChecks } from '@/features/app/composables/useFormChecks'
import { useMessage } from '@/lib/useMessage'
import { useInstanceStore } from '@/store/instanceStore'
import type { ErrorCode } from '@shared/zod/multiadmin/instance.dto'
import { errorKey } from '@/lib/multiadminErrors'
import { useInstanceEditor, type InstanceForm } from '../stores/instanceEditor'
import { parseKeyFile } from '../keyFile'
import { instancesPath } from '../paths'
import { mdiCheck, mdiClose } from '@mdi/js'

/** Drawer to add (no `id`) or edit one managed firewall. */
const props = defineProps<{ id?: string }>()

const closeAfter = useCloseAfter(instancesPath)
const { t } = useTranslation()
const { render } = useMessage()
const text = useFieldText('multiadmin.instances')
const editor = useInstanceEditor()
const instances = useInstanceStore()

const draft = ref<InstanceForm | null>(null)
// Provides `dirty` to the drawer. The backend checks an instance only when it is tested or saved.
const { errors, markSubmitted, dirty } = useFormChecks({
  values: draft,
  saved: () => editor.detail?.form,
  validator: null,
  verify: () => undefined,
  validations: toRef(editor, 'validations'),
})
/** The field errors as text; the store holds codes. */
const messages = computed<Record<string, string>>(() =>
  Object.fromEntries(
    Object.entries(errors.value).map(([field, code]) => [field, t(errorKey(code as ErrorCode))])
  )
)

/** Host and any port of a URL; '' while it is not one yet. */
function hostOf(url: string): string {
  try {
    return new URL(url.trim()).host
  } catch {
    return ''
  }
}

/** The name last taken from the URL. A name the user typed is left alone. */
let autoName = ''
function prefillName(url: string) {
  const form = draft.value
  const host = hostOf(url)
  if (!form || !host) return
  if (form.name === '' || form.name === autoName) form.name = host
  autoName = host
}

async function load() {
  draft.value = null
  await editor.open(props.id)
  draft.value = editor.detail ? { ...editor.detail.form } : null
  autoName = hostOf(draft.value?.url ?? '')
}
watch(() => props.id, load, { immediate: true })
onUnmounted(() => editor.close())

// Named as saved, not as edited.
const name = computed(() => editor.detail?.form.name ?? '')
const title = computed(() =>
  props.id ? name.value || t('multiadmin.instances.title_one') : t('multiadmin.instances.new')
)

const choices = computed(() =>
  (props.id ? ['keep', 'login', 'key'] : ['login', 'key']).map((value) => ({
    value,
    text: text.option('credentials', value),
  }))
)

const keyFileError = computed(() => {
  const pasted = draft.value?.keyFile.trim()
  return pasted && !parseKeyFile(pasted)
    ? t('multiadmin.instances.fields.key_file.validation.format')
    : messages.value.keyFile
})

const testResult = computed(() => (draft.value ? editor.testResult(draft.value) : null))
/** The test button: outlined until a test ran, then filled in its outcome's colour. */
const testButton = computed(() => {
  if (testResult.value === 'passed') return { color: 'success', variant: 'flat' as const }
  return testResult.value === 'failed'
    ? { color: 'warning', variant: 'flat' as const }
    : { color: 'primary', variant: 'outlined' as const }
})

async function test() {
  if (!draft.value) return
  markSubmitted()
  await editor.test(draft.value)
}

async function save() {
  const form = draft.value
  if (!form || !editor.canSave(form)) return
  markSubmitted()
  await closeAfter(() => editor.save(form))
}

async function remove() {
  const { id } = props
  if (id) await closeAfter(() => instances.remove(id))
}
</script>

<template>
  <FormDrawer
    :title="title"
    :close-to="instancesPath"
    form-id="instance-form"
    :editor="editor"
    :retry="load"
    :unavailable="editor.unavailable ? render(editor.unavailable) : undefined"
    :save-disabled="!draft || !editor.canSave(draft)"
    :clean="!dirty"
    @submit="save"
  >
    <template #actions>
      <v-btn
        v-bind="testButton"
        :disabled="!draft || !editor.canTest(draft) || editor.testing"
        @click="test"
      >
        <v-icon
          v-if="testResult"
          :icon="testResult === 'passed' ? mdiCheck : mdiClose"
          class="me-2"
          aria-hidden="true"
        />
        {{
          editor.testing
            ? $t('multiadmin.instances.test.pending')
            : $t('multiadmin.instances.test.label')
        }}
      </v-btn>
    </template>
    <template v-if="draft">
      <DetailSection>
        <CheckField
          id="instance-enabled"
          v-model="draft.enabled"
          :label="text.label('enabled')"
          :error="messages.enabled"
          switch
        />
        <TextField
          id="instance-url"
          v-model="draft.url"
          :label="text.label('url')"
          :help="text.help('url')"
          :error="messages.url"
          @update:model-value="prefillName"
        />
        <TextField
          id="instance-name"
          v-model="draft.name"
          :label="text.label('name')"
          :error="messages.name"
        />
      </DetailSection>

      <DetailSection :legend="text.label('credentials')">
        <v-alert
          :model-value="!!editor.credentialsError"
          color="error"
          class="mb-3"
        >
          {{ render(editor.credentialsError) }}
        </v-alert>
        <v-radio-group
          id="instance-credentials"
          v-model="draft.choice"
          name="instance-credentials"
          :aria-label="text.label('credentials')"
          :class="{ 'mb-3': draft.choice !== 'keep' }"
        >
          <v-radio
            v-for="choice in choices"
            :key="choice.value"
            :label="choice.text"
            :value="choice.value"
          />
        </v-radio-group>
        <template v-if="draft.choice === 'login'">
          <TextField
            id="instance-username"
            v-model="draft.username"
            :label="text.label('username')"
            :help="text.help('username')"
            :error="messages.username"
          />
          <TextField
            id="instance-password"
            v-model="draft.password"
            type="password"
            :label="text.label('password')"
            :help="text.help('password')"
            :error="messages.password"
          />
        </template>
        <template v-else-if="draft.choice === 'key'">
          <TextAreaField
            id="instance-key-file"
            v-model="draft.keyFile"
            :label="text.label('keyFile')"
            :help="text.help('keyFile')"
            :placeholder="text.placeholder('keyFile')"
            :error="keyFileError"
            :rows="5"
            monospace
          />
        </template>
        <!-- The button shows a pass by colour and icon; this says it aloud. A
             failure is announced by the alert above. -->
        <p
          class="d-sr-only"
          role="status"
        >
          {{ testResult === 'passed' ? $t('multiadmin.instances.test.succeeded') : '' }}
        </p>
      </DetailSection>

      <DetailSection v-if="id">
        <RemoveButton
          :title="$t('multiadmin.instances.remove.title', { name })"
          :message="$t('multiadmin.instances.remove.message', { name })"
          :label="$t('multiadmin.instances.remove.label')"
          @confirm="remove"
        />
      </DetailSection>
    </template>
  </FormDrawer>
</template>
