/** Resizes jsdom's window (1024 x 768), which Vuetify's `useDisplay` follows. */
export function resizeWindow(width: number, height = 900) {
  Object.assign(window, { innerWidth: width, innerHeight: height })
  window.dispatchEvent(new Event('resize'))
}
