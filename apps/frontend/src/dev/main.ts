import { openUsages, type Inspector } from './inspectorUsage'

// The inspector sets this once its overlay is mounted, which has no event.
const timer = setInterval(() => {
  const inspector = (window as { __VUE_INSPECTOR__?: Inspector }).__VUE_INSPECTOR__
  if (!inspector) return
  clearInterval(timer)
  openUsages(inspector)
}, 100)
