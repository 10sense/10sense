import { computed, shallowRef } from 'vue'
import { defineStore } from 'pinia'
import { fitsGitHub, issueUrl } from '../bugReport'

/**
 * The bug report being written (`BugReportDrawer`). It outlives its drawer until it
 * was taken to GitHub or is discarded, but not a reload of the page.
 *
 * Whether the user then created the issue is GitHub's to know: nothing tells us.
 */
export const useBugReportStore = defineStore('app/bugReport', () => {
  const isOpen = shallowRef(false)
  const title = shallowRef('')
  const report = shallowRef('')
  /** The text the report began with; null without a report. */
  const started = shallowRef<string | null>(null)
  /** The link that was opened last. */
  const openedUrl = shallowRef('')

  const url = computed(() => issueUrl(title.value, report.value))
  const fits = computed(() => fitsGitHub(url.value))
  /** GitHub was opened with the report as it is now: an edit since makes it a draft again. */
  const isOnGitHub = computed(() => openedUrl.value === url.value)

  /** Opens the drawer, with the draft there is or else with the text that `start` gives. */
  function open(start: () => string) {
    if (started.value === null) {
      started.value = start()
      report.value = started.value
    }
    isOpen.value = true
  }

  /** The user followed `url`. */
  function markOpened() {
    openedUrl.value = url.value
  }

  function discard() {
    isOpen.value = false
    started.value = null
    title.value = ''
    report.value = ''
    openedUrl.value = ''
  }

  /** Closes the drawer, and keeps the draft unless it is on GitHub or nothing was written. */
  function close() {
    const untouched = !title.value.trim() && report.value === started.value
    if (isOnGitHub.value || untouched) discard()
    else isOpen.value = false
  }

  return { isOpen, title, report, url, fits, isOnGitHub, open, markOpened, close, discard }
})
