<script setup lang="ts">
import {
  computed,
  onBeforeUnmount,
  shallowRef,
  useId,
  useTemplateRef,
  watch,
  type ComponentPublicInstance,
} from 'vue'
import { mdiClose, mdiPlus } from '@mdi/js'
import { useMessage } from '@/lib/useMessage'
import ActionError from '@/features/app/components/ActionError.vue'
import ConfirmingButton from '@/features/app/components/ConfirmingButton.vue'
import CopyableLabel from '@/features/app/components/CopyableLabel.vue'
import EmptyListCard from '@/features/app/components/EmptyListCard.vue'
import MiddleTruncate from '@/features/app/components/MiddleTruncate.vue'
import StateNotice from '@/features/app/components/StateNotice.vue'
import { keepFocus } from '@/features/app/composables/keepFocus'
import { useApiKeysStore, type NewApiKey as NewKey } from '../stores/apiKeys'
import NewApiKey from './NewApiKey.vue'

/**
 * The API tab of the user drawer: the user's keys, each removable, and a button
 * that creates one. Both take effect at once. It is inside the drawer's form, so
 * nothing in here may submit.
 */
const props = defineProps<{
  uuid: string
  /** As saved. */
  username: string
}>()

const { render } = useMessage()
const id = useId()
const { list, creation, removal } = useApiKeysStore()
// Right away: the tabs of the drawer are all rendered when it opens.
void list.load()

const keys = computed(() => list.rows.filter(({ username }) => username === props.username))
/** What StateNotice shows. */
const notice = computed(() => {
  if (list.loading && keys.value.length === 0) return { state: 'loading' as const }
  return list.error && !list.loading ? { state: 'error' as const, message: render(list.error) } : {}
})

/** With its secret, so here and not in the store, and only while on screen. */
const created = shallowRef<NewKey | null>(null)
/** Counts the users shown: a key that comes after its user has gone is not shown. */
let visit = 0
function forget() {
  visit++
  created.value = null
}
watch(() => props.uuid, forget)
onBeforeUnmount(forget)

const createButton = useTemplateRef<ComponentPublicInstance>('createButton')
const createElement = () => createButton.value?.$el as HTMLElement | undefined
/** The dialog cannot give the focus back: the button was disabled when it opened. */
const focusCreate = () => createElement()?.focus()

function create() {
  const current = visit
  void keepFocus(
    () =>
      creation.run(props.username, (key) => {
        if (visit !== current) return false
        created.value = key
        return true
      }),
    createElement
  )
}

function remove(keyId: string) {
  const trigger = document.activeElement
  void keepFocus(async () => {
    if (!(await removal.run(keyId))) return
    // The button that asked goes with its key, but only once it has faded out.
    if (document.activeElement === trigger || document.activeElement === document.body)
      focusCreate()
  }, createElement)
}
</script>

<template>
  <div
    :id="`${id}-label`"
    class="field-label mb-1"
  >
    {{ $t('settings.users.users.api_keys.title') }}
  </div>

  <ActionError :action="creation" />
  <ActionError :action="removal" />
  <StateNotice
    v-bind="notice"
    @retry="list.load()"
  />

  <v-list
    :aria-labelledby="`${id}-label`"
    select-strategy="leaf"
  >
    <v-fade-transition group>
      <v-list-item
        v-for="apiKey in keys"
        :key="apiKey.id"
        class="py-3 mb-4"
        color="primary"
        variant="tonal"
      >
        <div class="font-monospace text-body-small">
          <CopyableLabel block>
            <MiddleTruncate :text="apiKey.key" />
          </CopyableLabel>
        </div>
        <template #append>
          <ConfirmingButton
            icon
            variant="text"
            size="small"
            :aria-label="$t('settings.users.users.api_keys.remove.label', { key: apiKey.key })"
            :title="$t('settings.users.users.api_keys.remove.title')"
            :message="$t('settings.users.users.api_keys.remove.message')"
            :disabled="removal.busy"
            @confirm="remove(apiKey.id)"
          >
            <v-icon :icon="mdiClose" />
          </ConfirmingButton>
        </template>
      </v-list-item>
    </v-fade-transition>
  </v-list>
  <EmptyListCard
    v-if="!keys.length && !list.loading && !list.error"
    class="mb-4"
  >
    <p class="text-body-medium text-medium-emphasis mb-2">
      {{ $t('settings.users.users.api_keys.empty') }}
    </p>
  </EmptyListCard>

  <v-btn
    ref="createButton"
    variant="flat"
    color="primary"
    :prepend-icon="mdiPlus"
    :loading="creation.busy"
    :disabled="creation.busy"
    @click="create"
  >
    {{ $t('settings.users.users.api_keys.create') }}
  </v-btn>

  <NewApiKey
    :username="username"
    :api-key="created"
    @done="created = null"
    @closed="focusCreate"
  />
</template>

<style scoped src="@/features/app/components/form/field.css"></style>
