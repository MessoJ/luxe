import { defineLink } from "@medusajs/framework/utils"
import ProductModule from "@medusajs/medusa/product"
import LuxeLooksModule from "../modules/luxe-looks"

export default defineLink(
  ProductModule.linkable.product,
  {
    linkable: LuxeLooksModule.linkable.luxeLookItem,
    isList: true,
    deleteCascade: true,
  },
)
