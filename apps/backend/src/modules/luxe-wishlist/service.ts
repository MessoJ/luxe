import { MedusaService } from "@medusajs/framework/utils"
import WishlistItem from "./models/wishlist-item"

class LuxeWishlistModuleService extends MedusaService({
  WishlistItem,
}) {}

export default LuxeWishlistModuleService
