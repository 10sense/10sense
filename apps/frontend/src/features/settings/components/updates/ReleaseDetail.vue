<script setup lang="ts">
import { computed, onMounted, watch } from 'vue'
import { useTranslation } from 'i18next-vue'
import { FontAwesomeIcon } from '@fortawesome/vue-fontawesome'
import { faArrowUpRightFromSquare } from '@fortawesome/free-solid-svg-icons'
import DetailDrawer from '@/features/app/components/DetailDrawer.vue'
import { useMessage } from '@/lib/useMessage'
import { settingsPaths } from '../../paths'
import { releaseDay, releaseUrl, useFirmwareInfoStore } from '../../stores/updates/firmwareInfo'
import { useReleaseNotesStore } from '../../stores/updates/releaseNotes'
import DrawerFooter from '@/features/app/components/DrawerFooter.vue'
import InfoList from '../common/InfoList.vue'
import ContentPlaceholder from '../common/ContentPlaceholder.vue'
import StateNotice from '@/features/app/components/StateNotice.vue'
import ReleaseNotesText from './ReleaseNotesText.vue'

/**
 * One release of the history: its date, its notes and its page on GitHub. The
 * release comes from the list that the tab loads (`core/firmware/info`); opened
 * by its URL the drawer waits for it, and says so when the release is not there.
 */
const props = defineProps<{ id: string }>()

const { t } = useTranslation()
const { render } = useMessage()
const info = useFirmwareInfoStore()
const notes = useReleaseNotesStore()

const release = computed(() => info.changelog.find(({ version }) => version === props.id))

const loadState = computed(() => {
  if (release.value) return undefined
  if (info.error) return 'error'
  if (!info.isLoaded) return 'loading'
  return 'empty'
})

const infoItems = computed<[label: string, value: string][]>(() => {
  if (!release.value) return []
  const day = releaseDay(release.value)
  return [
    [
      t('settings.updates.status.release.fields.date.label'),
      day ? t('settings.updates.status.release_date', { date: day }) : release.value.date,
    ],
    [t('settings.updates.status.release.fields.series.label'), release.value.series],
  ]
})

const installed = computed(() => props.id === info.installedRelease)
const github = computed(() => releaseUrl(props.id))

onMounted(() => void info.load())
// The notes of the release shown, also when the drawer moves to another one.
watch(
  release,
  (shown) => {
    if (shown) void notes.load(shown.version)
  },
  { immediate: true }
)
</script>

<template>
  <DetailDrawer
    :title="$t('settings.updates.status.release.title', { version: id })"
    :close-to="settingsPaths.updatesStatus"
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

    <template v-if="release">
      <p
        v-if="installed"
        class="fw-semibold"
      >
        {{ $t('settings.updates.status.release.installed') }}
      </p>
      <InfoList
        :items="infoItems"
        columns
      />
      <a
        v-if="github"
        class="d-inline-block mb-3"
        :href="github"
        target="_blank"
        rel="noopener noreferrer"
        >{{ $t('settings.updates.status.release.github')
        }}<FontAwesomeIcon
          :icon="faArrowUpRightFromSquare"
          class="ms-1 small"
          aria-hidden="true"
      /></a>

      <h3 class="fs-6 fw-semibold mt-3">{{ $t('settings.updates.status.release.notes') }}</h3>
      <ReleaseNotesText
        :version="release.version"
        class="mb-3"
      />
    </template>

    <template #footer="{ close }">
      <DrawerFooter @close="close" />
    </template>
  </DetailDrawer>
</template>
