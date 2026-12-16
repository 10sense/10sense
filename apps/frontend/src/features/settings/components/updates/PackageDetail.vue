<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useTranslation } from 'i18next-vue'
import DetailDrawer from '@/features/app/components/DetailDrawer.vue'
import { useMessage } from '@/lib/useMessage'
import ConfirmingButton from '@/features/app/components/ConfirmingButton.vue'
import { settingsPaths } from '../../paths'
import { useFirmwareInfoStore } from '../../stores/updates/firmwareInfo'
import { useFirmwareJobStore } from '../../stores/updates/job'
import { isAddressablePackageName } from '../../stores/updates/packageName'
import { usePackageLicenseStore } from '../../stores/updates/packageLicense'
import CollapsibleSection from '../common/CollapsibleSection.vue'
import ContentPlaceholder from '../common/ContentPlaceholder.vue'
import DrawerFooter from '@/features/app/components/DrawerFooter.vue'
import InfoList from '../common/InfoList.vue'
import Notice from '@/features/app/components/Notice.vue'
import OutputBlock from '../common/OutputBlock.vue'
import StateNotice from '@/features/app/components/StateNotice.vue'
import SettingsCard from '@/features/app/components/SettingsCard.vue'
import { mdiLock, mdiLockOpenVariant } from '@mdi/js'

/**
 * Read-only drawer of one installed package. The package comes from the list
 * that the firewall answers (`core/firmware/info`, slow), which the tab loads
 * too: opened by its URL the drawer waits for it, and says so when the package
 * is not there. Lock, unlock and reinstall are firmware jobs.
 */
const props = defineProps<{ id: string }>()

const { t } = useTranslation()
const { render } = useMessage()
const info = useFirmwareInfoStore()
const job = useFirmwareJobStore()
const license = usePackageLicenseStore()

const pkg = computed(() => info.installedPackages.find(({ name }) => name === props.id))

/** The sets whose reinstall reboots the firewall. */
const isSet = computed(() => pkg.value?.name === 'base' || pkg.value?.name === 'kernel')

const isAddressable = computed(() => isAddressablePackageName(props.id))

const state = computed(() => {
  if (pkg.value) return undefined
  if (info.loading) return 'loading'
  if (info.error && !info.isLoaded) return 'error'
  if (!info.isLoaded) return 'loading'
  return 'empty'
})

/** The license section, closed at first: its text is read when it opens. */
const licenseOpen = ref(false)
watch(
  () => (licenseOpen.value && pkg.value && isAddressable.value ? pkg.value.name : undefined),
  (name) => {
    if (name) void license.load(name)
  },
  { immediate: true }
)

/** What the lock icon after the name says, on hover and focus and to screen readers. */
const lockHint = computed(() =>
  pkg.value?.locked
    ? t('settings.updates.packages.actions.locked_help')
    : t('settings.updates.packages.lock_state.unlocked')
)

const lockLabel = computed(() =>
  pkg.value?.locked
    ? t('settings.updates.packages.actions.unlock')
    : t('settings.updates.packages.actions.lock')
)

/**
 * The action that was pressed, to show its button at work while the job runs
 * and the list is read again after it: only then does the drawer show its result.
 */
const pressed = ref<'lock' | 'reinstall' | null>(null)
watch(
  () => job.busy || info.loading,
  (working) => {
    if (!working) pressed.value = null
  }
)
// The list is read again when a job ends: until then `locked` may be out of date.
const blocked = computed(() => job.busy || info.loading || !isAddressable.value)

// The drawer is reused for another package.
watch(
  () => props.id,
  () => (pressed.value = null)
)

async function run(which: 'lock' | 'reinstall') {
  const current = pkg.value
  if (!current) return
  pressed.value = which
  const action = which === 'lock' ? (current.locked ? 'unlock' : 'lock') : 'reinstall'
  if (!(await job.start(action, current.name))) pressed.value = null
}

/** Version and size, side by side. */
const sizeItems = computed<[string, string][]>(() => {
  const p = pkg.value
  if (!p) return []
  return [
    [t('settings.updates.packages.fields.version.label'), p.version],
    [t('settings.updates.packages.fields.size.label'), p.size],
  ]
})

const otherItems = computed<[string, string][]>(() => {
  const p = pkg.value
  if (!p) return []
  return [
    [t('settings.updates.packages.fields.repository.label'), p.repository],
    [t('settings.updates.packages.fields.license.label'), p.license],
    [t('settings.updates.packages.fields.comment.label'), p.comment],
  ]
})

const reinstallConfirm = computed(() => {
  const name = props.id
  return isSet.value
    ? {
        title: t('settings.updates.packages.actions.reinstall_reboot_confirm.title'),
        message: t('settings.updates.packages.actions.reinstall_reboot_confirm.message'),
        proceed: t('settings.updates.packages.actions.reinstall_reboot_confirm.proceed'),
      }
    : {
        title: t('settings.updates.packages.actions.reinstall_confirm.title', { name }),
        message: t('settings.updates.packages.actions.reinstall_confirm.message'),
        proceed: t('settings.updates.packages.actions.reinstall_confirm.proceed'),
      }
})
</script>

<template>
  <DetailDrawer
    :title="$t('settings.updates.packages.title_one')"
    :close-to="settingsPaths.updatesPackages"
  >
    <StateNotice
      v-if="state === 'error'"
      state="error"
      :message="info.error ? render(info.error) : ''"
      @retry="info.load()"
    />
    <StateNotice
      v-else-if="state === 'empty'"
      state="empty"
      :message="$t('settings.common.drawer.not_found')"
    />
    <ContentPlaceholder
      v-else-if="state === 'loading'"
      :lines="[40, 30, 50, 100, 90, 95]"
    />

    <template v-if="pkg">
      <SettingsCard :title="pkg.name">
        <template #info>
          <!-- The lock state is an icon after the name, its hint a tooltip and its name. -->
          <InfoList
            :items="[]"
            class="info-part"
          >
            <dt class="text-body-small font-weight-regular text-medium-emphasis">
              {{ $t('settings.updates.packages.fields.name.label') }}
            </dt>
            <dd class="mb-2 text-break">
              {{ pkg.name }}
              <span
                class="lock-state ms-1"
                :class="{ 'text-medium-emphasis': !pkg.locked }"
                role="img"
                tabindex="0"
                :aria-label="lockHint"
              >
                <v-icon
                  :icon="pkg.locked ? mdiLock : mdiLockOpenVariant"
                  aria-hidden="true"
                />
                <!-- For the eye: the icon is named by the hint. -->
                <v-tooltip
                  activator="parent"
                  location="top"
                  :text="lockHint"
                  :activator-props="{ 'aria-describedby': undefined }"
                  aria-hidden="true"
                />
              </span>
            </dd>
          </InfoList>
          <InfoList
            :items="sizeItems"
            columns
            class="info-part"
          />
          <InfoList :items="otherItems" />

          <CollapsibleSection
            v-model:open="licenseOpen"
            :title="$t('settings.updates.packages.sections.license')"
          >
            <Notice
              v-if="!isAddressable"
              variant="secondary"
            >
              {{ $t('settings.updates.packages.license.unavailable') }}
            </Notice>
            <StateNotice
              v-else-if="license.error"
              state="error"
              :message="render(license.error)"
              @retry="license.load(pkg.name)"
            />
            <StateNotice
              v-else-if="license.loading"
              state="loading"
            />
            <Notice
              v-else-if="license.hasNone"
              variant="secondary"
            >
              {{ $t('settings.updates.packages.license.none') }}
            </Notice>
            <!-- The text is the package's own file: shown as text, nothing else. -->
            <OutputBlock
              v-else-if="license.text !== null"
              :label="$t('settings.updates.packages.license.output')"
              :text="license.text"
            />
          </CollapsibleSection>
        </template>
      </SettingsCard>

      <SettingsCard
        :title="$t('settings.updates.packages.sections.actions')"
        :description="pkg.locked ? undefined : $t('settings.updates.packages.actions.lock_help')"
      >
        <template #notice>
          <Notice
            v-if="!isAddressable"
            variant="warning"
          >
            {{ $t('settings.updates.packages.actions.name_unsupported') }}
          </Notice>
        </template>
        <template #actions>
          <v-btn
            variant="outlined"
            size="small"
            :loading="pressed === 'lock'"
            :disabled="blocked"
            @click="run('lock')"
          >
            <v-icon
              :icon="pkg.locked ? mdiLockOpenVariant : mdiLock"
              class="me-1"
              aria-hidden="true"
            />{{ lockLabel }}
          </v-btn>
          <ConfirmingButton
            variant="outlined"
            size="small"
            :title="reinstallConfirm?.title"
            :message="reinstallConfirm?.message"
            :confirm-label="reinstallConfirm?.proceed"
            :loading="pressed === 'reinstall'"
            :disabled="blocked"
            @confirm="run('reinstall')"
          >
            {{ $t('settings.updates.packages.actions.reinstall') }}
          </ConfirmingButton>
        </template>
      </SettingsCard>
    </template>

    <template #footer="{ close }">
      <DrawerFooter @close="close" />
    </template>
  </DetailDrawer>
</template>

<style scoped>
.lock-state {
  cursor: help;
}

/* The parts of one list: the gap between them is that between its items. */
.info-part {
  margin-bottom: 0 !important;
}
</style>
