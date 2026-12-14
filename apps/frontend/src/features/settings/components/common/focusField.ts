/**
 * Focuses the field with the given element id, e.g. from an error summary's
 * link. The id may be that of a group of controls (MultiSelectField): then the
 * button that opens the group, if it has one, or else its first input, as a
 * group's help button is not what the user came for.
 */
export function focusField(id: string) {
  const el = document.getElementById(id)
  const control =
    document.getElementById(`${id}-toggle`) ??
    el?.querySelector<HTMLElement>('input, select, textarea') ??
    el
  control?.focus()
}
