<script setup lang="ts">
import { BBadge } from 'bootstrap-vue-next'
import { FontAwesomeIcon } from '@fortawesome/vue-fontawesome'
import { faPlus } from '@fortawesome/free-solid-svg-icons'
import { computed, nextTick, ref, useTemplateRef, watch } from 'vue'
import { useRouter } from 'vue-router'
import { useTranslation } from 'i18next-vue'
import DetailDrawer from '@/features/app/components/DetailDrawer.vue'
import { useMessage } from '@/lib/useMessage'
import ConfirmingButton from '@/features/app/components/ConfirmingButton.vue'
import { settingsPaths } from '../../paths'
import { useFirmwareInfoStore } from '../../stores/updates/firmwareInfo'
import { useFirmwareJobStore } from '../../stores/updates/job'
import { isAddressablePackageName } from '../../stores/updates/packageName'
import { usePluginDetailsStore } from '../../stores/updates/pluginDetails'
import {
  hasUnknownOrigin,
  isOffered,
  isThirdParty,
  pluginState,
} from '../../stores/updates/pluginState'
import ContentPlaceholder from '../common/ContentPlaceholder.vue'
import DrawerFooter from '@/features/app/components/DrawerFooter.vue'
import InfoList from '../common/InfoList.vue'
import Notice from '@/features/app/components/Notice.vue'
import StateNotice from '@/features/app/components/StateNotice.vue'
import SettingsCard from '@/features/app/components/SettingsCard.vue'

/**
 * Read-only drawer of one plugin, installed or not. The plugin comes from the
 * list that the firewall answers (`core/firmware/info`, slow), which the tab
 * loads too: opened by its URL the drawer waits for it, and says so when the
 * plugin is not there. Install and remove are firmware jobs. The details are the
 * repository's text about the plugin; their failure is only that card's.
 */
const props = defineProps<{ id: string }>()

const { t } = useTranslation()
const { render } = useMessage()
const info = useFirmwareInfoStore()
const job = useFirmwareJobStore()
const details = usePluginDetailsStore()
const router = useRouter()

const plugin = computed(() => info.plugins.find(({ name }) => name === props.id))
const state = computed(() =>
  plugin.value ? pluginState(plugin.value, isOffered(info.plugins)) : undefined
)

const isAddressable = computed(() => isAddressablePackageName(props.id))

const loadState = computed(() => {
  if (plugin.value) return undefined
  if (info.loading) return 'loading'
  if (info.error && !info.isLoaded) return 'error'
  if (!info.isLoaded) return 'loading'
  return 'empty'
})

// The details are loaded when the drawer opens, and again for another plugin.
watch(
  () => (plugin.value && isAddressable.value ? plugin.value.name : undefined),
  (name) => {
    if (name) void details.load(name)
  },
  { immediate: true }
)

/**
 * The action that was pressed, to show its button at work while the job runs
 * and the list is read again after it: only then does the drawer show its result.
 */
const pressed = ref<'install' | 'remove' | null>(null)
watch(
  () => job.busy || info.loading,
  (working) => {
    if (working) return
    // An install or uninstall that worked ends the drawer's task: back to the
    // list. An uninstalled plugin that no repository offers leaves the list.
    const installed = plugin.value?.installed ?? false
    const worked =
      (pressed.value === 'install' && installed) || (pressed.value === 'remove' && !installed)
    pressed.value = null
    if (worked) void router.push(settingsPaths.updatesPlugins)
  }
)
// The drawer is reused for another plugin.
watch(
  () => props.id,
  () => (pressed.value = null)
)
// The list is read again when a job ends: until then `installed` may be out of date.
const blocked = computed(() => job.busy || info.loading || !isAddressable.value)

/**
 * Install or Remove: when a job ends and the list says that the plugin is
 * installed (or no longer), the one takes the other's place.
 */
const action = computed<'install' | 'remove'>(() =>
  plugin.value?.installed ? 'remove' : 'install'
)

// When that replaces the button that had the focus, the focus goes to the new
// one instead of dropping to the page.
const actionBox = useTemplateRef('actionBox')
// Not for another plugin shown in the same drawer: only its own action changing.
watch([() => props.id, action] as const, async ([id], [previous]) => {
  if (id !== previous) return
  await nextTick()
  const active = document.activeElement
  if (!active || active === document.body) actionBox.value?.querySelector('button')?.focus()
})

async function run() {
  const current = plugin.value
  if (!current) return
  const which = action.value
  pressed.value = which
  if (!(await job.start(which, current.name))) pressed.value = null
}

/** Size and tier, side by side. */
const sizeItems = computed<[string, string][]>(() => {
  const p = plugin.value
  if (!p) return []
  return [
    [t('settings.updates.plugins.fields.size.label'), p.size],
    [
      t('settings.updates.plugins.fields.tier.label'),
      p.tier === '' ? t('settings.updates.plugins.tier_none') : p.tier,
    ],
  ]
})

const infoItems = computed<[string, string][]>(() => {
  const p = plugin.value
  if (!p) return []
  return [[t('settings.updates.plugins.fields.repository.label'), p.repository]]
})

/** The state badge's colour; its words say the same. */
const stateVariant = computed(() => {
  if (state.value === 'installed') return 'success'
  if (state.value === 'available') return 'secondary'
  return 'warning'
})

/** Only a third-party plugin asks before it is installed. */
const installConfirm = computed(() => {
  const p = plugin.value
  if (!p || !isThirdParty(p)) return undefined
  return {
    title: t('settings.updates.plugins.third_party.title'),
    message: hasUnknownOrigin(p)
      ? t('settings.updates.plugins.third_party.unknown_origin')
      : t('settings.updates.plugins.third_party.message'),
    proceed: t('settings.updates.plugins.third_party.proceed'),
  }
})
</script>

<template>
  <DetailDrawer
    :title="$t('settings.updates.plugins.title_one')"
    :close-to="settingsPaths.updatesPlugins"
  >
    <StateNotice
      v-if="loadState === 'error'"
      state="error"
      :message="info.error ? render(info.error) : ''"
      @retry="info.load()"
    />
    <StateNotice
      v-else-if="loadState === 'empty'"
      state="empty"
      :message="$t('settings.common.drawer.not_found')"
    />
    <ContentPlaceholder
      v-else-if="loadState === 'loading'"
      :lines="[40, 30, 50, 100, 90, 95]"
    />

    <template v-if="plugin">
      <SettingsCard :title="`${plugin.name} ${plugin.version}`">
        <template #title>
          {{ plugin.name }}
          <span class="fw-normal text-body-secondary ms-1">{{ plugin.version }}</span>
          <template v-if="state">{{ ' ' }}</template>
          <BBadge
            v-if="state"
            :variant="stateVariant"
            class="ms-2 text-wrap text-start align-text-bottom"
          >
            {{ $t(`settings.updates.plugins.states.${state}`) }}
          </BBadge>
        </template>
        <template #info>
          <!-- The repository's text about the plugin, under its name. -->
          <div class="mb-3">
            <Notice
              v-if="!isAddressable"
              variant="secondary"
            >
              {{ $t('settings.updates.plugins.details.unavailable') }}
            </Notice>
            <StateNotice
              v-else-if="details.error"
              state="error"
              :message="render(details.error)"
              @retry="details.load(plugin.name)"
            />
            <ContentPlaceholder
              v-else-if="details.loading"
              :lines="[50, 100, 80]"
            />
            <Notice
              v-else-if="details.hasNone"
              variant="secondary"
            >
              {{ $t('settings.updates.plugins.details.none') }}
            </Notice>
            <!-- Shown as text, nothing else; its own line breaks kept. -->
            <p
              v-else-if="details.text !== null"
              class="plugin-details text-break mb-0"
            >
              {{ details.text.trim() }}
            </p>
          </div>
          <InfoList
            :items="sizeItems"
            columns
            class="info-part"
          />
          <InfoList :items="infoItems" />
        </template>
      </SettingsCard>

      <Notice
        v-if="!isAddressable"
        variant="warning"
      >
        {{ $t('settings.updates.plugins.actions.name_unsupported') }}
      </Notice>
      <div ref="actionBox">
        <ConfirmingButton
          v-if="action === 'remove'"
          variant="outline-danger"
          size="sm"
          :title="$t('settings.updates.plugins.remove_confirm.title', { name: plugin.name })"
          :message="$t('settings.updates.plugins.remove_confirm.message')"
          :loading="pressed === 'remove'"
          :loading-text="$t('common.working')"
          :disabled="blocked"
          @confirm="run()"
        >
          {{ $t('settings.updates.plugins.actions.uninstall') }}
        </ConfirmingButton>
        <ConfirmingButton
          v-else
          variant="primary"
          :title="installConfirm?.title"
          :message="installConfirm?.message"
          :confirm-label="installConfirm?.proceed"
          :loading="pressed === 'install'"
          :loading-text="$t('settings.updates.plugins.actions.installing')"
          :disabled="blocked"
          @confirm="run()"
        >
          <FontAwesomeIcon
            :icon="faPlus"
            class="me-1"
            aria-hidden="true"
          />{{ $t('settings.updates.plugins.actions.install') }}
        </ConfirmingButton>
      </div>
    </template>

    <template #footer="{ close }">
      <DrawerFooter @close="close" />
    </template>
  </DetailDrawer>
</template>

<style scoped>
.plugin-details {
  white-space: pre-line;
}

/* The parts of one list: the gap between them is that between its items. */
.info-part {
  margin-bottom: 0 !important;
}
</style>
