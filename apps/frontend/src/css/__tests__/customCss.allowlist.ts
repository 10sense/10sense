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

/** Not yet replaced by Vuetify props, utilities or theme values (#46). */
const PENDING = 'pending'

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
  'features/app/components/DangerZoneSection.vue': { style: 1, why: PENDING },
  'features/app/components/DetailDrawer.vue': { style: 1, why: PENDING },
  'features/app/components/DetailForm.vue': { style: 1, why: PENDING },
  'features/app/components/EmptyListCard.vue': { style: 1, why: PENDING },
  'features/app/components/PendingChangesButton.vue': { style: 1, why: PENDING },
  'features/app/components/PlaceholderCard.vue': { style: 1, deep: 1, why: PENDING },
  'features/app/components/RefreshButton.vue': { style: 1, deep: 2, why: PENDING },
  'features/app/components/SettingsCard.vue': { style: 1, why: PENDING },
  'features/app/components/SettingsForm.vue': { style: 1, why: PENDING },
  'features/app/components/ToolForm.vue': { style: 1, why: PENDING },
  'features/app/components/filter/FilterField.vue': { style: 1, why: PENDING },
  'features/app/components/form/HelpTip.vue': { style: 2, why: PENDING },
  'features/app/components/form/MultiSelectDisclosure.vue': {
    style: 1,
    important: 1,
    why: 'A disclosure drawn as a filled field: Vuetify has no field that opens a list in place.',
  },
  'features/app/components/form/MultiSelectField.vue': {
    style: 1,
    why: 'The legend floats so that the help button goes beside it.',
  },
  'features/app/components/form/RequiredMark.vue': { style: 1, why: PENDING },
  'features/app/components/form/SearchField.vue': { style: 1, why: PENDING },
  'features/app/components/form/TextAreaField.vue': { style: 1, deep: 1, why: PENDING },
  'features/app/components/interfaces/InterfaceMultiselect.vue': { style: 1, why: PENDING },
  'features/app/components/log/LogViewer.vue': { style: 1, why: PENDING },
  'features/app/components/panel/PanelTabs.vue': { style: 1, why: PENDING },
  'features/app/components/shell/ConnectionLostOverlay.vue': { style: 1, why: PENDING },
  'features/app/components/shell/NavRail.vue': {
    style: 1,
    why: 'Crops the logo SVG to its symbol: Vuetify has no fixed-size utility.',
  },
  'features/app/components/shell/SystemStatusList.vue': { style: 1, why: PENDING },
  'features/app/components/shell/SystemStatusMenu.vue': { style: 1, why: PENDING },
  'features/app/components/shell/TopBarIdentity.vue': { style: 1, why: PENDING },
  'features/app/components/table/DataTable.vue': { style: 1, deep: 4, why: PENDING },
  'features/app/components/table/StatusDot.vue': { style: 1, why: PENDING },
  'features/app/views/AppShellLayout.vue': {
    style: 1,
    why: 'No focus ring around the page: Vuetify has no outline utility.',
  },
  'features/interfaces/hostwatch/views/SettingsView.vue': { style: 1, why: PENDING },
  'features/interfaces/settings/views/GeneralView.vue': { style: 1, why: PENDING },
  'features/interfaces/settings/views/Ipv6View.vue': { style: 1, deep: 1, why: PENDING },
  'features/login/views/LoginView.vue': { style: 1, inlineStyle: 1, why: PENDING },
  'features/mock/components/MockCardForm.vue': { style: 1, why: PENDING },
  'features/mock/views/MockPage.vue': { style: 1, why: PENDING },
  'features/multiadmin/views/InstancesListView.vue': { style: 1, why: PENDING },
  'features/power/views/PowerView.vue': { style: 1, why: PENDING },
  'features/reporting/components/BarChart.vue': { style: 1, why: 'Chart drawing: bar shapes.' },
  'features/reporting/components/ChartGrid.vue': { style: 1, why: PENDING },
  'features/reporting/components/DateField.vue': { style: 1, why: PENDING },
  'features/reporting/components/FlowDetail.vue': { style: 1, why: PENDING },
  'features/reporting/components/HealthReportDetail.vue': { style: 1, why: PENDING },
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
  'features/reporting/components/QueryDetail.vue': { style: 1, why: PENDING },
  'features/reporting/components/ResetSection.vue': { style: 1, why: PENDING },
  'features/reporting/components/StatCards.vue': { style: 1, why: PENDING },
  'features/reporting/components/TalkerConnectionsCard.vue': {
    style: 1,
    deep: 1,
    why: 'Fixed columns and a fade-out for connections that end.',
  },
  'features/reporting/components/TalkerHostCard.vue': { style: 1, why: PENDING },
  'features/reporting/components/TimeChart.vue': {
    style: 1,
    why: 'Chart drawing: SVG strokes, fills and the tooltip.',
  },
  'features/reporting/components/TrafficTile.vue': { style: 1, why: PENDING },
  'features/reporting/views/TopTalkersView.vue': { style: 1, why: PENDING },
  'features/reporting/views/TrafficGraphView.vue': { style: 1, why: PENDING },
  'features/services/captiveportal/components/SessionDetail.vue': { style: 1, why: PENDING },
  'features/services/captiveportal/components/VoucherDetail.vue': { style: 1, why: PENDING },
  'features/services/dnsmasq/components/LeaseDetail.vue': { style: 1, why: PENDING },
  'features/services/dnsmasq/views/SettingsView.vue': { style: 1, why: PENDING },
  'features/services/ids/components/AlertDetail.vue': { style: 1, why: PENDING },
  'features/services/ids/components/RuleFacts.vue': { style: 1, why: PENDING },
  'features/services/ids/components/RuleFilter.vue': { style: 1, why: PENDING },
  'features/services/ids/components/RulesetDetail.vue': { style: 1, why: PENDING },
  'features/services/ids/components/RulesetProperties.vue': { style: 1, why: PENDING },
  'features/services/ids/views/SettingsView.vue': { style: 1, why: PENDING },
  'features/services/kea/ddns/views/SettingsView.vue': { style: 1, why: PENDING },
  'features/services/kea/dhcpv4/components/LeaseDetail.vue': { style: 1, why: PENDING },
  'features/services/kea/dhcpv4/views/SettingsView.vue': { style: 1, why: PENDING },
  'features/services/kea/dhcpv6/components/LeaseDetail.vue': { style: 1, why: PENDING },
  'features/services/kea/dhcpv6/views/SettingsView.vue': { style: 1, why: PENDING },
  'features/services/monit/components/StatusDetail.vue': { style: 1, why: PENDING },
  'features/services/monit/views/SettingsView.vue': { style: 1, why: PENDING },
  'features/services/unbound/views/SettingsView.vue': { style: 1, why: PENDING },
  'features/services/unbound/views/StatisticsView.vue': { style: 1, why: PENDING },
  'features/settings/backup/components/BackupDetail.vue': { style: 1, deep: 2, why: PENDING },
  'features/settings/components/InfoList.vue': { style: 1, why: PENDING },
  'features/settings/components/OutputBlock.vue': {
    style: 1,
    why: 'Command output: scrolls, keeps its spacing, each line its own background.',
  },
  'features/settings/components/SettingsPage.vue': { style: 1, why: PENDING },
  'features/settings/scheduled-tasks/components/JobSummary.vue': { style: 1, why: PENDING },
  'features/settings/updates/components/FirmwareJobPanel.vue': {
    style: 1,
    deep: 1,
    important: 1,
    why: PENDING,
  },
  'features/settings/updates/components/PackageDetail.vue': {
    style: 1,
    important: 1,
    why: PENDING,
  },
  'features/settings/updates/components/PackageNameDetails.vue': { style: 1, why: PENDING },
  'features/settings/updates/components/PluginDetail.vue': { style: 1, important: 1, why: PENDING },
  'features/settings/updates/components/ReleaseNotesText.vue': { style: 1, deep: 1, why: PENDING },
  'features/settings/updates/components/UpdateDetail.vue': { style: 1, why: PENDING },
  'features/settings/updates/views/PluginsView.vue': { style: 1, why: PENDING },
  'features/settings/updates/views/StatusView.vue': { style: 1, important: 1, why: PENDING },
  'features/settings/users/components/MiddleTruncate.vue': {
    style: 1,
    why: 'Truncates in the middle: Vuetify truncates only at the end.',
  },
  'features/tools/components/TraceResult.vue': { style: 1, why: PENDING },
  'features/vpn/status/components/FactItem.vue': { style: 1, why: PENDING },
  'features/vpn/status/components/FactList.vue': { style: 1, why: PENDING },
  'features/vpn/wireguard/components/IpField.vue': {
    style: 1,
    why: 'Domain field: address tokens with inline validation and suggestions.',
  },
  'features/vpn/wireguard/components/PeerGeneratorModal.vue': { style: 1, why: PENDING },
}
