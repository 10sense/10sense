/**
 * The custom CSS the app has, per file under `src/`: `<style>` blocks (or the
 * file, for a .css file), `:deep(...)` selectors, `!important` and static
 * `style="..."` attributes. Each entry says why Vuetify cannot do it. New
 * custom CSS fails `customCss.spec.ts` until it is listed here, with a reason;
 * removing some fails it too, until the count here is lowered.
 *
 * Bound `:style` is not counted: it is for values that change.
 */
export interface CustomCss {
  style?: number
  deep?: number
  important?: number
  inlineStyle?: number
  why: string
}

export const customCssAllowlist: Record<string, CustomCss> = {
  'css/main.css': {
    style: 1,
    why: 'Resets and link colours Vuetify has none of; each rule says why.',
  },
  'features/app/components/ClipboardCopyButton.vue': {
    style: 1,
    why: 'Places CopiedBadge at the end of the button.',
  },
  'features/app/components/CopiedBadge.vue': {
    style: 1,
    why: 'A badge that fades in and out over the copied text: Vuetify has no timed fade.',
  },
  'features/app/components/CopyableLabel.vue': {
    style: 1,
    deep: 2,
    why: 'A button dressed as the text around it, with a copy icon on hover: Vuetify has no such component.',
  },
  'features/app/components/DangerZoneSection.vue': {
    style: 1,
    why: 'A tint of a theme colour under its own text: Vuetify\'s tint (variant="tonal") colours the text too.',
  },
  'features/app/components/DetailDrawer.vue': {
    style: 1,
    why: 'No focus ring on the title that takes the focus on open: Vuetify has no outline utility.',
  },
  'features/app/components/DetailForm.vue': {
    style: 1,
    why: "Scrolls to below the drawer's padding: Vuetify has no scroll-margin utility.",
  },
  'features/app/components/PendingChangesButton.vue': {
    style: 1,
    why: 'A tint of a theme colour under its own text: Vuetify\'s tint (variant="tonal") colours the text too, and has no fade.',
  },
  'features/app/components/PlaceholderCard.vue': {
    style: 1,
    deep: 1,
    why: 'A field-high skeleton line: v-skeleton-loader has no prop for its height.',
  },
  'features/app/components/SettingsCard.vue': {
    style: 1,
    why: 'Kept as asked in review: its fieldset draws no frame of its own, the card under the heading does.',
  },
  'features/app/components/ToolForm.vue': {
    style: 1,
    why: 'Kept as asked in review: a width belongs in the component, not in a prop at its call site.',
  },
  'features/app/components/filter/FilterField.vue': {
    style: 1,
    why: 'Kept as asked in review: a width belongs in the component, not in a prop at its call site.',
  },
  'features/app/components/form/HelpTip.vue': {
    style: 1,
    why: "The tooltip's link in its text colour: Vuetify has no class for an inherited colour.",
  },
  'features/app/components/form/MultiSelectDisclosure.vue': {
    style: 1,
    important: 1,
    why: 'A disclosure drawn as a filled field: Vuetify has no field that opens a list in place.',
  },
  'features/app/components/form/MultiSelectField.vue': {
    style: 1,
    why: 'The legend floats so that the help button goes beside it.',
  },
  'features/app/components/panel/PanelTabs.vue': {
    style: 1,
    why: 'Kept as asked in review: a width belongs in the component, not in a prop at its call site.',
  },
  'features/app/components/shell/ConnectionLostOverlay.vue': {
    style: 1,
    why: 'A tint of a theme colour under its own text: Vuetify\'s tint (variant="tonal") colours the text too.',
  },
  'features/app/components/shell/NavRail.vue': {
    style: 1,
    why: 'Crops the logo SVG to its symbol: Vuetify has no fixed-size utility.',
  },
  'features/app/components/table/DataTable.vue': {
    style: 1,
    deep: 4,
    why: 'Indents grouped rows and fades a loading table: v-data-table has no props for its cells.',
  },
  'features/app/views/AppShellLayout.vue': {
    style: 1,
    why: 'No focus ring around the page: Vuetify has no outline utility.',
  },
  'features/login/views/LoginView.vue': {
    style: 1,
    why: 'Kept as asked in review: a width belongs in the component, not in a prop at its call site.',
  },
  'features/mock/components/MockCardForm.vue': {
    style: 1,
    why: 'Kept as asked in review: a height belongs in the component, not in a prop at its call site.',
  },
  'features/mock/views/MockPage.vue': {
    style: 1,
    why: 'Kept as asked in review: a width belongs in the component, not in a prop at its call site.',
  },
  'features/multiadmin/views/InstancesListView.vue': {
    style: 1,
    why: "A button that reads as the row's name: Vuetify has no such component.",
  },
  'features/power/views/PowerView.vue': {
    style: 1,
    why: 'The buttons centred in the height below the top bar, which Vuetify has no utility for; their width, as asked in review.',
  },
  'features/reporting/components/BarChart.vue': { style: 1, why: 'Chart drawing: bar shapes.' },
  'features/reporting/components/LiveChart.vue': {
    style: 1,
    why: 'Chart drawing: SVG strokes, fills and the tooltip.',
  },
  'features/reporting/components/LiveSparkline.vue': {
    style: 1,
    why: 'Chart drawing: SVG strokes and the pointer dot.',
  },
  'features/reporting/components/PlotPlaceholder.vue': {
    style: 1,
    why: 'Chart placeholder: the plot margins and a pulse.',
  },
  'features/reporting/components/TalkerConnectionsCard.vue': {
    style: 1,
    deep: 1,
    why: 'Fixed columns and a fade-out for connections that end.',
  },
  'features/reporting/components/TimeChart.vue': {
    style: 1,
    why: 'Chart drawing: SVG strokes, fills and the tooltip.',
  },
  'features/settings/backup/components/BackupDetail.vue': {
    style: 1,
    deep: 2,
    why: 'A tint of a theme colour under its own text: Vuetify\'s tint (variant="tonal") colours the text too.',
  },
  'features/settings/components/OutputBlock.vue': {
    style: 1,
    why: 'Command output: scrolls, keeps its spacing, each line its own background.',
  },
  'features/settings/updates/components/FirmwareJobPanel.vue': {
    style: 1,
    deep: 1,
    important: 1,
    why: 'The output fills what is left of its column: Vuetify cannot size a child so.',
  },
  'features/settings/updates/components/PackageDetail.vue': {
    style: 1,
    important: 1,
    why: 'One list in parts, each an InfoList: its own margin below goes between them.',
  },
  'features/settings/updates/components/PackageNameDetails.vue': {
    style: 1,
    why: 'A dotted underline, which Vuetify has no utility for, and a height, as asked in review.',
  },
  'features/settings/updates/components/PluginDetail.vue': {
    style: 1,
    important: 1,
    why: 'One list in parts, each an InfoList: its own margin below goes between them.',
  },
  'features/settings/updates/components/ReleaseNotesText.vue': {
    style: 1,
    deep: 1,
    why: "The firewall's HTML, with no classes of ours: its lists' indent, which the reset takes away.",
  },
  'features/settings/updates/views/PluginsView.vue': {
    style: 1,
    why: 'No focus ring on the results, which take the focus after a check: Vuetify has no outline utility.',
  },
  'features/settings/updates/views/StatusView.vue': {
    style: 1,
    important: 1,
    why: "One list in parts, each an InfoList: its own margin below goes between them. Its columns' widths, as asked in review.",
  },
  'features/settings/users/components/MiddleTruncate.vue': {
    style: 1,
    why: 'Truncates in the middle: Vuetify truncates only at the end.',
  },
  'features/vpn/wireguard/components/IpField.vue': {
    style: 1,
    why: 'Domain field: address tokens with inline validation and suggestions.',
  },
  'features/vpn/wireguard/components/PeerGeneratorModal.vue': {
    style: 1,
    why: 'Kept as asked in review: a width belongs in the component, not in a prop at its call site.',
  },
}
