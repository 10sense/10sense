<script setup lang="ts">
import { computed } from 'vue'
import InterfaceBadge from './InterfaceBadge.vue'
import { mdiClose } from '@mdi/js'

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
  /** A fixed width, e.g. in a toolbar, so that it does not grow with the chosen. */
  width?: string
  /** Ids of the field's help and message. */
  describedby?: string
}>()
const model = defineModel<string[]>({ required: true })

const removable = computed(() => !props.required || model.value.length > 1)
/** In the order of the options, not of choosing; never none if required. */
function choose(names: string[]) {
  if (props.required && names.length === 0) return
  model.value = props.options.filter((name) => names.includes(name))
}
const remove = (name: string) => choose(model.value.filter((n) => n !== name))
/** Small, in a toolbar: at least wide enough for the placeholder and the arrow. */
const minWidth = computed(() =>
  props.small ? `calc(${(props.placeholder ?? '').length}ch + 4.5rem)` : undefined
)
</script>

<template>
  <!-- Escape closes the list, not the drawer around it. -->
  <div
    :style="{ minWidth }"
    @keydown.esc.stop
  >
    <v-autocomplete
      :id="id"
      :width="width"
      :model-value="model"
      :items="options"
      :placeholder="placeholder"
      :aria-describedby="describedby"
      :no-data-text="$t('app.interfaces.no_matches')"
      multiple
      hide-details
      @update:model-value="choose"
    >
      <template #selection="{ internalItem: item }">
        <InterfaceBadge
          class="me-1"
          :name="item.title"
          @mousedown.stop
        >
          <button
            v-if="removable"
            type="button"
            class="remove"
            :aria-label="$t('app.interfaces.remove', { name: item.title })"
            @mousedown.prevent.stop
            @click.stop="remove(item.title)"
          >
            <v-icon
              :icon="mdiClose"
              size="small"
              aria-hidden="true"
            />
          </button>
        </InterfaceBadge>
      </template>
      <template #item="{ props: itemProps, internalItem: item }">
        <v-list-item
          v-bind="itemProps"
          :title="undefined"
        >
          <template #prepend="{ isSelected }">
            <v-checkbox-btn
              :model-value="isSelected"
              tabindex="-1"
            />
          </template>
          <InterfaceBadge :name="item.title" />
        </v-list-item>
      </template>
    </v-autocomplete>
  </div>
</template>

<style scoped>
.remove {
  margin-left: 0.35rem;
  padding: 0;
  border: 0;
  background: none;
  color: inherit;
}
</style>
