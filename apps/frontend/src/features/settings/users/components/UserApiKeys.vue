<script setup lang="ts">
import { BButton } from 'bootstrap-vue-next'
import {
  computed,
  onBeforeUnmount,
  shallowRef,
  useTemplateRef,
  watch,
  type ComponentPublicInstance,
} from 'vue'
import { useMessage } from '@/lib/useMessage'
import RemoveButton from '@/features/app/components/RemoveButton.vue'
import ActionError from '@/features/app/components/ActionError.vue'
import InfoList from '../../components/common/InfoList.vue'
import { keepFocus } from '@/features/app/composables/keepFocus'
import StateNotice from '@/features/app/components/StateNotice.vue'
import SettingsCard from '@/features/app/components/SettingsCard.vue'
import { useApiKeysStore, type ApiKey, type NewApiKey as NewKey } from '../stores/apiKeys'
import NewApiKey from './NewApiKey.vue'

/**
 * The API tab of the user drawer. It is inside the drawer's form, so nothing in
 * here may submit.
 */
const props = defineProps<{
  uuid: string
  /** As saved. */
  username: string
}>()

const { render } = useMessage()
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

const newKey = useTemplateRef<ComponentPublicInstance>('newKey')
function create() {
  const current = visit
  void keepFocus(
    () =>
      creation.run(props.username, (key) => {
        if (visit !== current) return false
        created.value = key
        return true
      }),
    () => newKey.value?.$el as HTMLElement | undefined
  )
}

const keyList = useTemplateRef<HTMLElement>('keyList')
function remove({ id, key }: ApiKey) {
  void keepFocus(
    async () => {
      // Its secret is of no use any more.
      if ((await removal.run(id)) && created.value?.key === key) created.value = null
    },
    () => keyList.value
  )
}
</script>

<template>
  <SettingsCard
    :title="$t('settings.users.users.api_keys.title')"
    :description="$t('settings.users.users.api_keys.description')"
  >
    <template #notice>
      <ActionError :action="creation" />
      <ActionError :action="removal" />
    </template>
    <template #info>
      <StateNotice
        v-bind="notice"
        @retry="list.load()"
      />
      <div
        ref="keyList"
        role="group"
        tabindex="-1"
        :aria-label="$t('settings.users.users.api_keys.title')"
      >
        <!-- Named, as each has a button with the same label. -->
        <div
          v-for="apiKey in keys"
          :key="apiKey.id"
          class="mb-4"
          role="group"
          :aria-label="apiKey.key"
        >
          <InfoList :items="[[$t('settings.users.users.api_keys.fields.key.label'), apiKey.key]]" />
          <RemoveButton
            :title="$t('settings.users.users.api_keys.remove.title')"
            :message="$t('settings.users.users.api_keys.remove.message')"
            :label="$t('settings.users.users.api_keys.remove.button')"
            :disabled="removal.busy"
            @confirm="remove(apiKey)"
          />
        </div>
      </div>
      <NewApiKey
        v-if="created"
        ref="newKey"
        :username="username"
        :api-key="created"
      />
      <BButton
        v-else
        variant="outline-secondary"
        size="sm"
        :loading="creation.busy"
        :loading-text="$t('common.loading')"
        :disabled="creation.busy"
        @click="create"
      >
        {{ $t('settings.users.users.api_keys.create') }}
      </BButton>
    </template>
  </SettingsCard>
</template>
