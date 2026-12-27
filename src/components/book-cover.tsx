import { getImageProps } from "next/image";
import type { CSSProperties } from "react";

// Covers are tiny and fixed-size, so three densities are enough. Listing every
// breakpoint for each book is what made the books page's HTML heavy.
function getCoverSources(src: string, width: number, height: number) {
  const { props } = getImageProps({ src, alt: "", width, height });
  const { props: dense } = getImageProps({
    src,
    alt: "",
    width: width * 3,
    height: height * 3,
  });
  const denseSrc = dense.srcSet?.split(" ")[0] ?? dense.src;

  return { src: props.src, srcSet: `${props.srcSet}, ${denseSrc} 3x` };
}

export function BookCover({
  src,
  alt,
  width = 50,
  height = 75,
  loading = "eager",
}: {
  src: string;
  alt: string;
  width?: number;
  height?: number;
  loading?: "eager" | "lazy";
}) {
  const sources = getCoverSources(src, width, height);

  return (
    <div
      className="book-scene select-none"
      style={{ "--bw": `${width}px`, "--bh": `${height}px` } as CSSProperties}
    >
      <div className="book">
        <div className="book-front">
          {/* `loading` goes before the sources so it's set before they load. */}
          {/* biome-ignore lint/performance/noImgElement: already optimized through getImageProps */}
          <img
            loading={loading}
            decoding="async"
            {...sources}
            alt={alt}
            width={width}
            height={height}
            className="pointer-events-none block h-full w-full object-cover"
          />
        </div>
        {/* A stretched slice of the cover: same file as the front, no extra download. */}
        <div className="book-spine">
          {/* biome-ignore lint/performance/noImgElement: already optimized through getImageProps */}
          <img loading={loading} decoding="async" {...sources} alt="" />
        </div>
        <div className="book-pages"></div>
      </div>
      <div className="book-ground"></div>
    </div>
  );
}
