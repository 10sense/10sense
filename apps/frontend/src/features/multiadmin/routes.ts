import type { RouteRecordRaw } from 'vue-router'

const list = () => import('./views/InstancesListView.vue')
const detail = () => import('./components/InstanceDetail.vue')
const meta = { titleKey: 'multiadmin.title' } as const

// As in routing: the list stays mounted while the drawer is open.
export const multiadminRoutes: RouteRecordRaw[] = [
  { path: 'multiadmin', name: 'Instances', components: { default: list }, meta },
  {
    path: 'multiadmin/create',
    name: 'InstanceCreate',
    components: { default: list, detail },
    meta,
  },
  {
    path: 'multiadmin/edit/:id',
    name: 'InstanceEdit',
    components: { default: list, detail },
    props: { detail: true },
    meta,
  },
]
