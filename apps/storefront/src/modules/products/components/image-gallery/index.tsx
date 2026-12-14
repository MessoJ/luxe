"use client"

import { HttpTypes } from "@medusajs/types"
import useEmblaCarousel from "embla-carousel-react"
import { ChevronLeft, ChevronRight } from "lucide-react"
import { useCallback, useEffect, useState } from "react"
import StoreMediaImage from "@modules/common/components/store-media-image"

type ImageGalleryProps = {
  images: HttpTypes.StoreProductImage[]
  metadata: unknown
}

const ImageGallery = ({ images, metadata }: ImageGalleryProps) => {
  const [viewportRef, carouselApi] = useEmblaCarousel({ loop: false })
  const [selectedIndex, setSelectedIndex] = useState(0)
  const onSelect = useCallback(() => {
    if (carouselApi) {
      setSelectedIndex(carouselApi.selectedScrollSnap())
    }
  }, [carouselApi])

  useEffect(() => {
    if (!carouselApi) {
      return
    }

    carouselApi.on("select", onSelect)
    carouselApi.on("reInit", onSelect)

    return () => {
      carouselApi.off("select", onSelect)
      carouselApi.off("reInit", onSelect)
    }
  }, [carouselApi, onSelect])

  return (
    <div
      className="relative overflow-hidden rounded-card bg-surface-muted"
      data-testid="product-gallery"
    >
      {images.length ? (
        <>
          <div
            className="overflow-hidden focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
            ref={viewportRef}
            role="region"
            aria-roledescription="carousel"
            aria-label="Product images"
            tabIndex={0}
            onKeyDown={(event) => {
              if (event.key === "ArrowLeft") {
                carouselApi?.scrollPrev()
              } else if (event.key === "ArrowRight") {
                carouselApi?.scrollNext()
              }
            }}
          >
            <div className="flex touch-pan-y">
              {images.map((image, index) => (
                <div
                  key={image.id}
                  className="relative aspect-[4/5] min-w-0 flex-[0_0_100%] md:aspect-[4/5]"
                  id={image.id}
                >
                  {image.url ? (
                    <StoreMediaImage
                      metadata={metadata}
                      originalUrl={image.url}
                      use="pdpGallery"
                      alt={`${index === 0 ? "Front" : "Detail"} view of product`}
                      className="absolute inset-0 h-full w-full object-cover"
                      priority={index === 0}
                      loading={index === 0 ? undefined : "lazy"}
                    />
                  ) : null}
                </div>
              ))}
            </div>
          </div>
          <span
            className="absolute bottom-4 right-4 rounded-pill bg-surface/90 px-3 py-1.5 text-[13px] leading-[18px] text-ink"
            aria-live="polite"
            aria-atomic="true"
            data-testid="gallery-counter"
          >
            {selectedIndex + 1} / {images.length}
          </span>
          {images.length > 1 ? (
            <div className="absolute inset-y-0 left-0 right-0 flex items-center justify-between px-3">
              <button
                type="button"
                onClick={() => carouselApi?.scrollPrev()}
                aria-label="Previous image"
                disabled={selectedIndex === 0}
                className="flex size-11 items-center justify-center rounded-pill bg-surface/90 text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink disabled:opacity-40"
              >
                <ChevronLeft aria-hidden="true" size={20} />
              </button>
              <button
                type="button"
                onClick={() => carouselApi?.scrollNext()}
                aria-label="Next image"
                disabled={selectedIndex === images.length - 1}
                className="flex size-11 items-center justify-center rounded-pill bg-surface/90 text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink disabled:opacity-40"
              >
                <ChevronRight aria-hidden="true" size={20} />
              </button>
            </div>
          ) : null}
        </>
      ) : (
        <div className="flex aspect-[4/5] items-center justify-center px-6 text-center text-[15px] leading-[22px] text-ink-muted">
          Product images are unavailable.
        </div>
      )}
      {images.length > 1 ? (
        <div className="sr-only" aria-live="polite">
          Image {selectedIndex + 1} of {images.length}
        </div>
      ) : null}
    </div>
  )
}

export default ImageGallery
