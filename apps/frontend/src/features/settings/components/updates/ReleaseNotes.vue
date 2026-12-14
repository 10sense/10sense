<script setup lang="ts">
import { ref, watch } from 'vue'
import { useReleaseNotesStore } from '../../stores/updates/releaseNotes'
import CollapsibleSection from '../common/CollapsibleSection.vue'
import ReleaseNotesText from './ReleaseNotesText.vue'

/** The release notes of a version, read when the section is first opened. */
const props = defineProps<{ version: string }>()

const notes = useReleaseNotesStore()
const open = ref(false)

watch(open, (isOpen) => {
  if (isOpen) void notes.load(props.version)
})
</script>

<template>
  <CollapsibleSection
    v-model:open="open"
    :title="$t('settings.updates.status.detail.notes.title', { version })"
  >
    <ReleaseNotesText
      :version="version"
      class="mt-1 mb-3"
    />
  </CollapsibleSection>
</template>
