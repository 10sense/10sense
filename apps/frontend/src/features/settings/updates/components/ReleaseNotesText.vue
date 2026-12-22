<script setup lang="ts">
import { computed } from 'vue'
import SafeHtml from '@/features/app/components/SafeHtml.vue'
import { useLoadFailure } from '@/features/app/composables/useLoadFailure'
import { useReleaseNotesStore } from '../stores/releaseNotes'

/** The release notes of a version as read so far. The parent asks for them. */
const props = defineProps<{ version: string }>()

const notes = useReleaseNotesStore()
const held = computed(() => notes.get(props.version))

useLoadFailure(
  () => held.value?.error,
  () => notes.load(props.version)
)
</script>

<template>
  <div class="release-notes text-break">
    <!-- A failure to load is a toast. -->
    <template v-if="held?.error" />
    <p
      v-else-if="held?.hasNone"
      class="mb-0"
    >
      {{ $t('settings.updates.status.detail.notes.none') }}
    </p>
    <!-- Cleaned in the store: only text, lists and links are left. -->
    <SafeHtml
      v-else-if="held?.html"
      :html="held.html"
    />
    <p
      v-else
      class="mb-0"
    >
      <v-spinner
        aria-hidden="true"
        class="me-2"
      />{{ $t('common.loading') }}
    </p>
  </div>
</template>
