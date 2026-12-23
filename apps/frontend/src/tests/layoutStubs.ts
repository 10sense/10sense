import { defineComponent, h } from 'vue'

/**
 * Vuetify's layout parts (`v-system-bar`, `v-app-bar`, `v-navigation-drawer`, `v-bottom-navigation`, `v-main`) need a
 * `v-app` above them, which a mounted component doesn't have. In specs they
 * are their tag with their slots and attributes: the specs test what is in
 * them, not Vuetify's layout.
 */
const layoutStub = (name: string, tag: string) =>
  defineComponent({
    name,
    inheritAttrs: false,
    props: {
      tag: { type: String, default: tag },
      modelValue: { type: Boolean, default: undefined },
      rail: Boolean,
      persistent: Boolean,
    },
    emits: ['update:modelValue'],
    setup(props, { attrs, slots }) {
      return () =>
        h(
          props.tag,
          {
            ...attrs,
            'data-rail': props.rail || undefined,
            'data-open': props.modelValue === undefined ? undefined : String(props.modelValue),
            'data-persistent': props.persistent || undefined,
          },
          [slots.prepend?.(), slots.default?.(), slots.append?.()]
        )
    },
  })

export const layoutStubs = {
  VSystemBar: layoutStub('VSystemBar', 'div'),
  VAppBar: layoutStub('VAppBar', 'header'),
  VNavigationDrawer: layoutStub('VNavigationDrawer', 'nav'),
  VBottomNavigation: layoutStub('VBottomNavigation', 'nav'),
  VMain: layoutStub('VMain', 'main'),
}
