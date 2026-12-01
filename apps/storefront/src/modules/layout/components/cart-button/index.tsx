import { retrieveCart } from "@lib/data/cart"
import CartDropdown from "../cart-dropdown"

export default async function CartButton({
  variant,
}: {
  variant?: "default" | "dock"
}) {
  const cart = await retrieveCart().catch(() => null)

  return <CartDropdown cart={cart} variant={variant} />
}
