<script setup lang="ts">
import { computed } from 'vue'
import { FontAwesomeIcon } from '@fortawesome/vue-fontawesome'
import { faXmark } from '@fortawesome/free-solid-svg-icons'
import Multiselect from '@/features/app/components/multiselect'
import InterfaceBadge from './InterfaceBadge.vue'

/**
 * Chooses network interfaces, shown as badges in the colours that
 * `provideInterfaceColors` gives them. Beside charts in the same colours it is
 * their legend, which needs `required`: at least one stays chosen.
 */
const props = defineProps<{
  id: string
  options: string[]
  placeholder?: string
  required?: boolean
  small?: boolean
}>()
const model = defineModel<string[]>({ required: true })

const removable = computed(() => !props.required || model.value.length > 1)
/** In the order of the options, not of choosing. */
function choose(names: string[]) {
  model.value = props.options.filter((name) => names.includes(name))
}
</script>

<template>
  <!-- Escape closes the list, not the drawer around it. -->
  <div
    :class="{ 'select-sm': small }"
    @keydown.esc.stop
  >
    <Multiselect
      :id="id"
      :model-value="model"
      :options="options"
      multiple
      :allow-empty="!required"
      :close-on-select="false"
      :show-labels="false"
      :max-height="240"
      :placeholder="placeholder ?? ''"
      @update:model-value="choose"
    >
      <template #tag="{ option, remove }">
        <InterfaceBadge
          class="me-1"
          :name="option"
          @mousedown.prevent
        >
          <button
            v-if="removable"
            type="button"
            class="remove"
            :aria-label="$t('app.interfaces.remove', { name: option })"
            @mousedown.prevent.stop
            @click.stop="remove(option)"
          >
            <FontAwesomeIcon
              :icon="faXmark"
              aria-hidden="true"
            />
          </button>
        </InterfaceBadge>
      </template>
      <template #option="{ option }">
        <InterfaceBadge :name="option" />
      </template>
      <template #noResult>{{ $t('app.interfaces.no_matches') }}</template>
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
