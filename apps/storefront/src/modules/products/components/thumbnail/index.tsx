import { Container, clx } from "@modules/common/components/ui"
import Image from "next/image"
import React from "react"
import { getStoreImageUrl } from "@lib/util/get-store-image-url"

import PlaceholderImage from "@modules/common/icons/placeholder-image"
import StoreMediaImage from "@modules/common/components/store-media-image"

type ThumbnailProps = {
  thumbnail?: string | null
  images?: { url?: string }[] | null
  size?: "small" | "medium" | "large" | "full" | "square"
  isFeatured?: boolean
  className?: string
  alt?: string
  loading?: "eager" | "lazy"
  mediaMetadata?: unknown
  mediaUse?: "productTile" | "cartThumbnail"
  "data-testid"?: string
}

const Thumbnail: React.FC<ThumbnailProps> = ({
  thumbnail,
  images,
  size = "small",
  isFeatured,
  className,
  alt = "",
  loading,
  mediaMetadata,
  mediaUse,
  "data-testid": dataTestid,
}) => {
  const initialImage = thumbnail || images?.[0]?.url

  return (
    <Container
      className={clx(
        "relative w-full overflow-hidden p-4 bg-ui-bg-subtle shadow-elevation-card-rest rounded-large group-hover:shadow-elevation-card-hover transition-shadow ease-in-out duration-150",
        className,
        {
          "aspect-[11/14]": isFeatured,
          "aspect-[9/16]": !isFeatured && size !== "square",
          "aspect-[1/1]": size === "square",
          "w-[180px]": size === "small",
          "w-[290px]": size === "medium",
          "w-[440px]": size === "large",
          "w-full": size === "full",
        }
      )}
      data-testid={dataTestid}
    >
      {mediaUse ? (
        <>
          <div className="absolute inset-0 flex items-center justify-center">
            <PlaceholderImage size={size === "small" ? 16 : 24} />
          </div>
          <StoreMediaImage
            metadata={mediaMetadata}
            originalUrl={initialImage}
            use={mediaUse}
            alt={alt}
            className="absolute inset-0 h-full w-full object-cover"
            loading={loading}
          />
        </>
      ) : (
        <ImageOrPlaceholder
          image={initialImage}
          size={size}
          alt={alt}
          loading={loading}
        />
      )}
    </Container>
  )
}

const ImageOrPlaceholder = ({
  image,
  size,
  alt,
  loading,
}: Pick<ThumbnailProps, "size" | "alt" | "loading"> & { image?: string }) => {
  return image ? (
    <Image
      src={getStoreImageUrl(image)}
      alt={alt ?? ""}
      className="absolute inset-0 object-cover object-center"
      draggable={false}
      loading={loading}
      sizes="(max-width: 576px) 280px, (max-width: 768px) 360px, (max-width: 992px) 480px, 800px"
      fill
    />
  ) : (
    <div className="w-full h-full absolute inset-0 flex items-center justify-center">
      <PlaceholderImage size={size === "small" ? 16 : 24} />
    </div>
  )
}

export default Thumbnail
