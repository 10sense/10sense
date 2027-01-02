import { createVuetify, type VuetifyOptions } from 'vuetify'
// One path per component: the `vuetify/components` barrel would load every
// component and its CSS, which each spec file pays for (setup imports this).
import { VAlert } from 'vuetify/components/VAlert'
import { VBtn } from 'vuetify/components/VBtn'
import { VChip } from 'vuetify/components/VChip'
import { VEmptyState } from 'vuetify/components/VEmptyState'
import { VMenu } from 'vuetify/components/VMenu'
import { VProgressCircular } from 'vuetify/components/VProgressCircular'
import { VSheet } from 'vuetify/components/VSheet'
import { VTooltip } from 'vuetify/components/VTooltip'
import { aliases, mdi } from 'vuetify/iconsets/mdi-svg'
import { dataThemeColors } from '@/features/app/dataColors'
import { severityThemeColors } from '@/features/app/components/log/severities'
import { tintThemeColors } from '@/features/app/shellTints'
import { createI18nextAdapter } from './vuetifyLocale'

/** Paging that every data table shares. */
const table = { hover: true, itemsPerPage: 25, itemsPerPageOptions: [25, 50, 100] }

/** Text-entry fields: filled, without the resting underline (`solo-filled`). */
const textFields = [
  'VTextField',
  'VTextarea',
  'VSelect',
  'VAutocomplete',
  'VCombobox',
  'VFileInput',
  'VDateInput',
]

const fields = Object.fromEntries(
  [
    'VInput',
    'VTextField',
    'VTextarea',
    'VSelect',
    'VAutocomplete',
    'VCombobox',
    'VCheckbox',
    'VSwitch',
    'VRadioGroup',
    'VFileInput',
    'VDateInput',
  ].map((key) => [
    key,
    { hideDetails: false, ...(textFields.includes(key) ? { variant: 'solo-filled' } : {}) },
  ])
)

/**
 * The scrim behind a temporary drawer and the connection dialog: darker than
 * Vuetify's 20% black, which on the dark plane hardly shows. `scrim-opacity` is
 * the connection dialog's (`opacity`), the other the drawer's own variable.
 */
const scrim = (opacity: number) => ({
  'scrim-opacity': opacity,
  'navigation-drawer-scrim-opacity': opacity,
})

/**
 * The app's appearance, set once. Call sites pass data and behaviour; a prop
 * written in a template overrides what is here, so appearance props don't go
 * in templates. Defaults under a wrapper's name (`DataTable`, `SectionDrawer`, …)
 * apply inside that wrapper, which calls `useDefaults()`.
 */
export const vuetifyOptions = (): VuetifyOptions => ({
  // No mobile layouts by default (card tables, stacked steppers). The section drawer
  // has its own (AppShellLayout).
  display: { mobileBreakpoint: 0 },
  locale: { adapter: createI18nextAdapter() },
  icons: { defaultSet: 'mdi', aliases, sets: { mdi } },
  theme: {
    defaultTheme: 'light',
    // WCAG AA (4.5:1) for state colours as text, also on their own tonal tint, and
    // for the text on them. Vuetify's light warning, success and info are too pale
    // for text, and it puts white (by APCA) on the dark theme's light colours.
    themes: {
      light: {
        colors: {
          background: '#EEEEEE',
          warning: '#A35200',
          success: '#1B5E20',
          info: '#0565A8',
          ...dataThemeColors('light'),
          ...tintThemeColors('light'),
          ...severityThemeColors('light'),
        },
        variables: scrim(0.4),
      },
      dark: {
        colors: {
          // A page slightly darker than the cards (`surface`), as in the light theme.
          background: '#171717',
          // Neutral, not Vuetify's lavender (an off switch's thumb).
          'surface-bright': '#bdbdbd',
          ...Object.fromEntries(
            ['primary', 'error', 'warning', 'success', 'info'].map((c) => [`on-${c}`, '#000000'])
          ),
          ...dataThemeColors('dark'),
          ...tintThemeColors('dark'),
          ...severityThemeColors('dark'),
        },
        variables: scrim(0.6),
      },
    },
  },
  aliases: {
    VListEmpty: VEmptyState,
    VNoMatches: VEmptyState,
    VIconButton: VBtn,
    VStatusChip: VChip,
    VServiceGate: VAlert,
    VContextPopover: VMenu,
    VSpinner: VProgressCircular,
    VHelpHint: VTooltip,
    VFormColumn: VSheet,
  },
  defaults: {
    global: { density: 'compact', ripple: false },
    // First: the entries below add to these, not the other way round.
    ...fields,
    // Buttons keep Vuetify's own size; the top bar and the side panels keep theirs compact.
    VBtn: { density: 'default' },
    AppTopBar: { VBtn: { density: 'compact' } },
    // Labels float inside these fields: a compact one has no room for that.
    PasswordForm: { VTextField: { density: 'comfortable' } },
    // An empty one only turns red, without a message.
    LoginForm: { VTextField: { density: 'comfortable', hideDetails: true } },
    // Tinted, not filled: alerts sit in the page as notes and messages.
    VAlert: { variant: 'tonal' },
    // Page cards are bordered (as the shared cards: `border rounded`); a card in a menu floats.
    VCard: { variant: 'flat', border: true, elevation: 1, class: 'mb-4' },
    VMenu: { VCard: { variant: 'elevated', border: false } },
    // Tools beside fields (refresh, columns, CSV): tinted like a field and as tall as
    // a compact one (40px); no density or size of an icon button comes to that.
    VIconButton: { variant: 'tonal', rounded: true, height: 40, width: 40 },
    // A service's gate: says the page's service is off, with a link to turn it on. A note
    // beside the content, not a banner across it.
    VServiceGate: {
      type: 'warning',
      variant: 'tonal',
      role: 'note',
      maxWidth: '75%',
      class: 'mb-3 mx-auto',
    },
    // A form's column, and what goes with it (notices, actions): no surface. The call site
    // sets its width.
    VFormColumn: { color: 'transparent' },
    // A state or a count beside text: small and tinted.
    VStatusChip: { size: 'small', variant: 'tonal' },
    // A card about what was clicked, under it: it holds text and controls, not a menu's items.
    VContextPopover: {
      location: 'bottom start',
      closeOnContentClick: false,
      transition: 'slide-y-transition',
      // Under VMenu's name: it gives its content only the defaults that go by that.
      VMenu: { VCard: { class: 'popover-shadow' } },
    },
    // As the interface badges in the tables: filled with the interface's colour.
    NetworkInterfaceLabel: { VChip: { size: 'small', variant: 'flat' } },
    // Work going on, inline in text or a button: as tall as the text.
    VSpinner: { indeterminate: true, size: 16, width: 2 },
    AddButton: { VBtn: { color: 'primary', variant: 'flat' } },
    // In a card, which has the surface and the shadow; the fields are there from the start.
    AdvancedPanel: { VExpansionPanels: { flat: true, static: true, eager: true } },
    // Actions on the chosen rows: the icon over the label. Not in their confirmation (a card).
    BulkSelectionActions: {
      VBtn: { stacked: true, variant: 'text' },
      VCard: { VBtn: { stacked: false } },
    },
    // In a list of cards: close together, and flat, as the rows of a table.
    RuleCard: { VCard: { elevation: 0, class: 'mb-2' } },
    ListTable: { VTable: { hover: true } },
    DataTable: { VDataTable: table, VDataTableServer: table, VDataTableVirtual: { hover: true } },
    LogTable: { VDataTableVirtual: { hover: true } },
    // Status messages: inset items, each tinted with its level's colour.
    SystemStatusList: { VList: { nav: true, variant: 'tonal' } },
    // Tier 0 on small screens: as high as its buttons (Vuetify's 56 cuts their labels).
    NavBar: { VBottomNavigation: { density: 'default', height: 64 } },
    // Tier 0 from md: the rail, at the width Vuetify's navigation buttons are laid out for.
    // Before the top bar in the layout: the full height, the bar beside it.
    NavRail: { VNavigationDrawer: { permanent: true, rail: true, railWidth: 96, order: -1 } },
    // Tier 1: opened and closed by the shell, never by Vuetify's own resize watcher.
    // As a rail it flies out on hover, after a moment (not when the pointer passes).
    SectionDrawer: {
      VNavigationDrawer: {
        width: 256,
        disableResizeWatcher: true,
        // Nor by its route watcher: choosing a section opens the drawer with its page.
        disableRouteWatcher: true,
        expandOnHover: true,
        openDelay: 150,
      },
      VList: { nav: true },
    },
    DrawerFrame: {
      VNavigationDrawer: {
        location: 'end',
        temporary: true,
        // First in the layout, before the rail: above the side panels and the top bar,
        // and so is its scrim (registered last, it would lie under the permanent drawers).
        order: -2,
        disableRouteWatcher: true,
        // Modal: focus moves in on open (captureFocus) and Tab stays in (retainFocus).
        captureFocus: true,
        retainFocus: true,
      },
    },
    // Modal dialogs: a confirmation's width; the content scrolls, the title and buttons stay.
    AppDialog: { VDialog: { maxWidth: 500, scrollable: true } },
    // Tells a result: narrower, as the connection-lost dialog is.
    ResultDialog: { VDialog: { maxWidth: 420 } },
    // On is the primary colour (Vuetify leaves on and off told apart by position only).
    VSwitch: { color: 'primary', hideDetails: false },
    VCheckbox: { color: 'primary', hideDetails: false },
    VRadio: { color: 'primary' },
    // Dots without a label beside them: room for a finger.
    TintField: { VRadioGroup: { density: 'default' } },
    // Flush with the page's left edge, as the title and tables are.
    VListEmpty: { justify: 'start', size: 40, class: 'px-0' },
    VNoMatches: { justify: 'start', size: 32, class: 'px-0' },
    VTooltip: { locationStrategy: 'connected' },
    HelpHint: { locationStrategy: 'connected' },
  },
})

export default () => createVuetify(vuetifyOptions())
