"use client"

import dynamic from "next/dynamic"
import { MagnifyingGlass } from "@medusajs/icons"
import Link from "next/link"
import { useParams } from "next/navigation"

import useToggleState from "@lib/hooks/use-toggle-state"
import SearchDrawer from "./drawer"

const InstantSearchPanel = dynamic(() => import("./instantsearch-panel"), {
  ssr: false,
})

const Search = () => {
  const { state: isOpen, open, close } = useToggleState()
  const { countryCode } = useParams<{ countryCode: string }>()

  return (
    <>
      <Link
        href={`/${countryCode}/search`}
        onClick={(event) => {
          event.preventDefault()
          open()
        }}
        aria-label="Search products"
        className="flex items-center hover:text-ui-fg-base"
        data-testid="nav-search-button"
      >
        <MagnifyingGlass aria-hidden="true" />
      </Link>

      <SearchDrawer isOpen={isOpen} close={close}>
        {isOpen ? <InstantSearchPanel onNavigate={close} /> : null}
      </SearchDrawer>
    </>
  )
}

export default Search
