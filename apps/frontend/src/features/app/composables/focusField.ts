const CONTROLS = 'input, select, textarea'

/**
 * Focuses the field with the given element id, e.g. from an error summary's
 * link. The id may be that of a group of controls (MultiSelectField): then the
 * button that opens the group, if it has one, or else its first input, as a
 * group's help button is not what the user came for.
 */
export function focusField(id: string) {
  const el = document.getElementById(id)
  const control =
    document.getElementById(`${id}-toggle`) ?? el?.querySelector<HTMLElement>(CONTROLS) ?? el
  control?.focus()
}

/**
 * Focuses the first field in `root`, in the order of the page, that is marked
 * `aria-invalid`: its control, or of a group the first one in it, or else the
 * group. One that cannot take the focus, as it is out of sight, is passed over.
 */
export function focusFirstInvalid(root: ParentNode) {
  for (const field of root.querySelectorAll<HTMLElement>('[aria-invalid="true"]')) {
    const control = field.querySelector<HTMLElement>(CONTROLS) ?? field
    control.focus()
    if (document.activeElement === control) return
  }
}
