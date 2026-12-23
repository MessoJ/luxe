import React from "react"

export type BrandLogoVariant = "horizontal" | "stacked"
export type BrandLogoTone = "light" | "dark"

type BrandLogoProps = {
  variant?: BrandLogoVariant
  tone?: BrandLogoTone
  className?: string
  alt?: string
  priority?: boolean
}

const ASSET_MAP: Record<
  BrandLogoVariant,
  Record<BrandLogoTone, { src: string; width: number; height: number }>
> = {
  horizontal: {
    light: {
      src: "/brand/logo-horizontal-light.webp",
      width: 320,
      height: 47,
    },
    dark: {
      src: "/brand/logo-horizontal-dark.webp",
      width: 320,
      height: 47,
    },
  },
  stacked: {
    light: {
      src: "/brand/logo-stacked-light.webp",
      width: 280,
      height: 150,
    },
    dark: {
      src: "/brand/logo-stacked-dark.webp",
      width: 280,
      height: 150,
    },
  },
}

const BrandLogo = ({
  variant = "horizontal",
  tone = "light",
  className = "h-5 w-auto",
  alt = "Luxe & Lace",
  priority = false,
}: BrandLogoProps) => {
  const asset = ASSET_MAP[variant][tone]

  return (
    <img
      src={asset.src}
      width={asset.width}
      height={asset.height}
      alt={alt}
      decoding="async"
      loading={priority ? "eager" : "lazy"}
      className={`block select-none object-contain ${className}`.trim()}
    />
  )
}

export default BrandLogo
