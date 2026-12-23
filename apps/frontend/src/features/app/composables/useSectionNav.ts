import { computed } from 'vue'
import { useRoute } from 'vue-router'
import { sectionForPath, sections, type Section } from '../sections'
import { useAccess } from './useAccess'
import { useShellLayout } from './useShellLayout'

/** The bottom bar's places: more do not fit a phone. */
const PLACES = 5

/** Divides the sections between the bottom bar and its More, both in the rail's order. */
export function divideForBar(visible: readonly Section[]): { bar: Section[]; more: Section[] } {
  if (visible.length <= PLACES) return { bar: [...visible], more: [] }
  // One place is More's. Those without a place of their own fill what is left.
  const first = [...visible.filter((s) => s.bar), ...visible.filter((s) => !s.bar)]
  const chosen = new Set(first.slice(0, PLACES - 1))
  return {
    bar: visible.filter((s) => chosen.has(s)),
    more: visible.filter((s) => !chosen.has(s)),
  }
}

/** Tier 0 for the rail and the bottom bar: the sections with a page the user can open. */
export function useSectionNav() {
  const route = useRoute()
  const { opens } = useAccess()
  const { bottomBar, modalSection } = useShellLayout()

  const visible = computed(() => sections.filter((s) => opens(`/${s.id}`)))
  const activeId = computed(() => sectionForPath(route.path)?.id)

  return {
    visible,
    activeId,
    /**
     * Where a section leads: to its first page. The current one stays on its page in
     * the rail while that opens the modal drawer of its pages.
     */
    linkTo: (section: Section) =>
      modalSection.value && !bottomBar.value && section.id === activeId.value
        ? route.fullPath
        : `/${section.id}`,
  }
}
