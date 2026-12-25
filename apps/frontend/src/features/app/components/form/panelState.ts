import type { AdvancedFieldsProps } from './AdvancedFields.vue'
import { needsAttention } from './shownFields'

/**
 * The props of `AdvancedFields` around the fields `keys`, those of them that
 * show: whether there is one, whether one keeps Save disabled, and how many
 * differ from their defaults (`isCustomized`, which knows the form's defaults).
 */
export function panelState(
  keys: readonly string[],
  state: { values: object; errors: Record<string, string>; required?: readonly string[] },
  isCustomized: (key: string) => boolean
): Required<AdvancedFieldsProps> {
  return {
    shown: keys.length > 0,
    attention: needsAttention(keys, state),
    customized: keys.filter(isCustomized).length,
  }
}
