<script setup lang="ts">
import { computed, onBeforeMount, onBeforeUnmount, useTemplateRef } from 'vue'
import { useTranslation } from 'i18next-vue'
import { storeToRefs } from 'pinia'
import { mdiClose, mdiContentPaste, mdiPlus } from '@mdi/js'
import CopyableLabel from '@/features/app/components/CopyableLabel.vue'
import EmptyListCard from '@/features/app/components/EmptyListCard.vue'
import HelpTip from '@/features/app/components/form/HelpTip.vue'
import { useSshKeysStore, type SshKeyStatus } from '../stores/sshKeyStore'

/**
 * The authorized keys of a user: a list of the stored lines, each removable, and
 * an input that adds one. The model stays the text, one key per line.
 */
// The binding of a text field has more than this takes.
defineOptions({ inheritAttrs: false })

const props = defineProps<{
  id: string
  label: string
  help?: string
  /** The firewall's message about the stored keys. */
  error?: string
}>()
const model = defineModel<string>({ required: true })

const { t } = useTranslation()

const store = useSshKeysStore()
const { draft, status } = storeToRefs(store)
const listed = computed(() => store.list(model.value))
// The store outlives this input, and what is in it is for this user only.
onBeforeMount(store.reset)
onBeforeUnmount(store.reset)

const rejections = {
  invalid: 'settings.users.users.ssh_keys.invalid',
  duplicate: 'settings.users.users.ssh_keys.duplicate',
  unreadable: 'settings.users.users.ssh_keys.paste_failed',
} as const satisfies Record<SshKeyStatus, string>
const message = computed(() => (status.value ? t(rejections[status.value]) : props.error))

const describedBy = computed(
  () =>
    [props.help && `${props.id}-help`, message.value && `${props.id}-error`]
      .filter(Boolean)
      .join(' ') || undefined
)

function paste(event: ClipboardEvent) {
  const text = event.clipboardData?.getData('text') ?? ''
  if (!store.paste(model, text)) store.edit(draft.value + text.trim())
}

// Browsers leave the clipboard out of pages served over plain http.
const canPaste = !!(navigator.clipboard as Clipboard | undefined)?.readText

function pasteClipboard() {
  input.value?.focus()
  void store.pasteClipboard(model)
}

const add = () => store.add(model)

const input = useTemplateRef<HTMLInputElement>('input')
function remove(index: number) {
  store.remove(model, index)
  // Its button goes with the key, but only once it has faded out.
  input.value?.focus()
}
</script>

<template>
  <div class="d-flex align-center ga-1 mb-1">
    <label
      :id="`${id}-label`"
      :for="id"
      class="field-label"
      >{{ label }}</label
    >
    <HelpTip
      v-if="help"
      :id="`${id}-help`"
      :label="label"
      :text="help"
    />
  </div>

  <v-list
    :aria-labelledby="`${id}-label`"
    select-strategy="leaf"
  >
    <v-fade-transition group>
      <v-list-item
        v-for="{ id: line, index, text, key } in listed"
        :key="line"
        class="py-3 mb-4"
        color="primary"
        variant="tonal"
      >
        <v-list-item-title>
          <CopyableLabel>{{
            key
              ? key.comment || $t('settings.users.users.ssh_keys.no_comment')
              : $t('settings.users.users.ssh_keys.invalid')
          }}</CopyableLabel>
        </v-list-item-title>
        <!-- In full: a fingerprint cut short cannot be compared. -->
        <div class="text-body-small text-medium-emphasis text-break">
          <template v-if="key">
            <div>{{ key.type }}</div>
            <div class="font-monospace">
              <CopyableLabel>{{ key.fingerprint }}</CopyableLabel>
            </div>
          </template>
          <div
            v-else
            class="font-monospace"
          >
            <CopyableLabel :content="key">{{ text }}</CopyableLabel>
          </div>
        </div>
        <template #append>
          <v-btn
            :icon="mdiClose"
            variant="text"
            size="small"
            :aria-label="
              $t('settings.users.users.ssh_keys.remove', {
                name: key?.comment || key?.fingerprint || text,
              })
            "
            @click="remove(index)"
          />
        </template>
      </v-list-item>
    </v-fade-transition>
  </v-list>
  <EmptyListCard v-if="!listed.length">
    <p class="text-body-medium text-medium-emphasis mb-2">
      {{ $t('settings.users.users.ssh_keys.empty') }}
    </p>
  </EmptyListCard>

  <!-- The input and its button as one control. -->
  <div class="d-flex">
    <!-- A key left in the input is added as the focus leaves it, e.g. for Save. -->
    <v-text-field
      :id="id"
      ref="input"
      :model-value="draft"
      :placeholder="$t('settings.users.users.ssh_keys.placeholder')"
      :error="!!message"
      :aria-describedby="describedBy"
      :aria-invalid="message ? 'true' : undefined"
      autocapitalize="off"
      autocomplete="off"
      :spellcheck="false"
      rounded="e-0"
      hide-details
      @update:model-value="store.edit"
      @keydown.enter.prevent="add"
      @paste.prevent="paste"
      @blur="add"
    >
      <template
        v-if="canPaste"
        #append-inner
      >
        <!-- Pressing it leaves the focus, and so the draft, in the input. -->
        <v-btn
          :icon="mdiContentPaste"
          variant="text"
          size="x-small"
          :aria-label="$t('settings.users.users.ssh_keys.paste')"
          @mousedown.prevent
          @click.stop="pasteClipboard"
        />
      </template>
    </v-text-field>
    <v-btn
      variant="tonal"
      rounded="s-0"
      class="h-auto align-self-stretch"
      :aria-label="$t('settings.users.users.ssh_keys.add')"
      :disabled="!draft.trim()"
      @click="add"
    >
      <v-icon :icon="mdiPlus" />
    </v-btn>
  </div>
  <div
    v-if="message"
    :id="`${id}-error`"
    class="field-message text-error"
  >
    {{ message }}
  </div>
</template>

<style scoped src="@/features/app/components/form/field.css"></style>
