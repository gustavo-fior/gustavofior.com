import Image, { getImageProps } from "next/image";
import type { CSSProperties } from "react";

export function BookCover({
  src,
  alt,
  width = 50,
  height = 75,
}: {
  src: string;
  alt: string;
  width?: number;
  height?: number;
}) {
  // The spine is a stretched slice of the cover, so a small copy is enough.
  const spine = getImageProps({ src, alt: "", width: 256, height: 256 });

  return (
    <div
      className="book-scene select-none"
      style={{ "--bw": `${width}px`, "--bh": `${height}px` } as CSSProperties}
    >
      <div className="book">
        <div className="book-front">
          <Image
            src={src}
            alt={alt}
            width={1000}
            height={1000}
            className="pointer-events-none block h-full w-full object-cover"
            sizes={`${width}px`}
            loading="eager"
          />
        </div>
        <div
          className="book-spine"
          style={{ backgroundImage: `url("${spine.props.src}")` }}
        ></div>
        <div className="book-pages"></div>
      </div>
      <div className="book-ground"></div>
    </div>
  );
}
