import { getImageProps } from "next/image";
import type { CSSProperties } from "react";

// Files twice the size of the cover on screen, to match `.book-front`, which is
// drawn at 2x and scaled down so it stays sharp once tilted in 3D. Three densities are enough for a fixed size, and listing
// every breakpoint for each book made the books page's HTML heavy.
const OVERSAMPLE = 2;

function getCoverSources(src: string, width: number, height: number) {
  const getProps = (scale: number) =>
    getImageProps({
      src,
      alt: "",
      width: width * scale,
      height: height * scale,
    }).props;
  const props = getProps(OVERSAMPLE);
  const dense = getProps(OVERSAMPLE * 3);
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
