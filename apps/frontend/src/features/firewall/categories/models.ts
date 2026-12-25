import { bool, defineModel, text } from '@/lib/model/schema'

/** A category (Category.xml, categoryEdit.xml): `color` six hex digits without `#`. */
export const categoryModel = defineModel({
  color: text(),
  name: text(),
  auto: bool(),
})
