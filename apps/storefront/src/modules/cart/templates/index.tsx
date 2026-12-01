import ItemsTemplate from "./items"
import Summary from "./summary"
import EmptyCartMessage from "../components/empty-cart-message"
import SignInPrompt from "../components/sign-in-prompt"
import Divider from "@modules/common/components/divider"
import { HttpTypes } from "@medusajs/types"
import CartSheet from "@modules/cart/components/cart-sheet"

const CartTemplate = ({
  cart,
  customer,
}: {
  cart: HttpTypes.StoreCart | null
  customer: HttpTypes.StoreCustomer | null
}) => {
  return (
    <>
      {cart?.items?.length ? (
        <CartSheet cart={cart} />
      ) : (
        <div className="px-4 pt-16 md:hidden">
          <EmptyCartMessage />
        </div>
      )}
      <div className="hidden py-8 md:block">
        <div className="content-container" data-testid="cart-container">
          {cart?.items?.length ? (
            <div className="grid grid-cols-1 gap-x-10 md:grid-cols-[minmax(0,1fr)_360px] xl:gap-x-20">
              <div className="flex flex-col gap-y-6 rounded-card border border-line bg-surface p-6 shadow-card">
                {!customer && (
                  <>
                    <SignInPrompt />
                    <Divider />
                  </>
                )}
                <ItemsTemplate cart={cart} />
              </div>
              <div className="relative">
                <div className="flex flex-col gap-y-8 sticky top-12">
                  {cart && cart.region && (
                    <div className="rounded-card border border-line bg-surface p-6 shadow-card">
                      <Summary cart={cart} />
                    </div>
                  )}
                </div>
              </div>
            </div>
          ) : (
            <EmptyCartMessage />
          )}
        </div>
      </div>
    </>
  )
}

export default CartTemplate
