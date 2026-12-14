<script setup lang="ts">
import { computed } from 'vue'
import { FontAwesomeIcon } from '@fortawesome/vue-fontawesome'
import { faXmark } from '@fortawesome/free-solid-svg-icons'
import Multiselect from '@/features/app/components/multiselect'
import type { Option } from '@shared/zod/common.dto'
import InterfaceBadge from './InterfaceBadge.vue'

/**
 * Chooses one network interface, shown as a badge in the colour that
 * `provideInterfaceColors` gives it, or none (''). `InterfaceMultiselect` is
 * for several.
 */
const props = defineProps<{
  id: string
  options: Option[]
  /** What choosing none means. */
  placeholder: string
  small?: boolean
}>()
const model = defineModel<string>({ required: true })

const current = computed(() => props.options.find(({ value }) => value === model.value) ?? null)
const width = computed(() => {
  const lengths = props.options.map(({ label }) => label.length)
  return props.small
    ? `calc(${Math.max(props.placeholder.length, ...lengths)}ch + 5rem)`
    : undefined
})
</script>

<template>
  <!-- Escape closes the list, not the drawer around it. -->
  <div
    :class="{ 'select-sm small': small }"
    :style="{ width }"
    @keydown.esc.stop
  >
    <Multiselect
      :id="id"
      :model-value="current"
      :options="options"
      :custom-label="(option: Option) => option.label"
      track-by="value"
      :show-labels="false"
      :max-height="240"
      :placeholder="current?.label ?? placeholder"
      @update:model-value="model = $event?.value ?? ''"
    >
      <template #singleLabel="{ option }">
        <InterfaceBadge
          :name="option.label"
          @mousedown.prevent
        >
          <button
            type="button"
            class="remove"
            :aria-label="$t('app.interfaces.remove', { name: option.label })"
            @mousedown.prevent.stop
            @click.stop="model = ''"
          >
            <FontAwesomeIcon
              :icon="faXmark"
              aria-hidden="true"
            />
          </button>
        </InterfaceBadge>
      </template>
      <template #option="{ option }">
        <InterfaceBadge :name="option.label" />
      </template>
      <template #noResult>{{ $t('app.interfaces.no_matches') }}</template>
      <template #noOptions>{{ $t('app.multiselect.no_options') }}</template>
    </Multiselect>
  </div>
</template>

<style scoped lang="scss" src="@/features/app/components/multiselect/field.scss"></style>
<style scoped>
.remove {
  margin-left: 0.35rem;
  padding: 0;
  border: 0;
  background: none;
  color: inherit;
}
</style>
