<script setup lang="ts">
/**
 * In the top bar, on every page: how many sources have changes to apply, and a
 * menu that lists them by page, each a link to the page. It doesn't apply: a
 * source can only be applied once its page has loaded.
 */
import { computed } from 'vue'
import { useDisplay } from 'vuetify'
import { mdiAlertCircle, mdiClockAlertOutline } from '@mdi/js'
import { useMessage } from '@/lib/useMessage'
import { useReconfigure, type SourceView } from './context'
import { pages, type PageEntry } from './registry'

const { render } = useMessage()
const { all, count } = useReconfigure()
// On a phone only the number: the words would push the user menu off the top bar.
const { smAndDown } = useDisplay()

interface Group {
  page: PageEntry
  sources: SourceView[]
}

/** The sources by page, each under the first page that declares it. */
const groups = computed<Group[]>(() => {
  const byPage = new Map<string, Group>()
  for (const source of all.value) {
    const page = pages[source.pages[0]!]!
    const group = byPage.get(page.key) ?? { page, sources: [] }
    group.sources.push(source)
    byPage.set(page.key, group)
  }
  return [...byPage.values()]
})
</script>

<template>
  <v-menu
    v-if="count > 0"
    location="bottom end"
  >
    <template #activator="{ props: activator }">
      <v-btn
        v-bind="activator"
        variant="flat"
        size="small"
        color="warning"
        :prepend-icon="mdiClockAlertOutline"
        :title="$t('app.pending.indicator', { count })"
      >
        {{ count }}
        <span :class="smAndDown ? 'd-sr-only' : 'ms-1'">{{ $t('app.pending.title') }}</span>
      </v-btn>
    </template>
    <v-list
      density="compact"
      :aria-label="$t('app.pending.all_pages')"
    >
      <template
        v-for="{ page, sources } in groups"
        :key="page.key"
      >
        <!-- A page of one source is one entry, named for the page. -->
        <v-list-item
          v-if="sources.length === 1"
          :to="page.to"
          :title="$t(page.titleKey)"
          :subtitle="render(sources[0]!.error) || undefined"
        >
          <template #append>
            <v-icon
              v-if="sources[0]!.error"
              :icon="mdiAlertCircle"
              color="error"
              aria-hidden="true"
            />
            <v-badge
              v-else-if="sources[0]!.changes.length > 0"
              :content="sources[0]!.changes.length"
              color="warning"
              inline
            />
          </template>
        </v-list-item>
        <template v-else>
          <v-list-subheader>{{ $t(page.titleKey) }}</v-list-subheader>
          <v-list-item
            v-for="source in sources"
            :key="source.id"
            :to="page.to"
            :title="$t(source.labelKey)"
            :subtitle="render(source.error) || undefined"
          >
            <template #append>
              <v-icon
                v-if="source.error"
                :icon="mdiAlertCircle"
                color="error"
                aria-hidden="true"
              />
              <v-badge
                v-else-if="source.changes.length > 0"
                :content="source.changes.length"
                color="warning"
                inline
              />
            </template>
          </v-list-item>
        </template>
      </template>
    </v-list>
  </v-menu>
</template>
