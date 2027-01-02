import fs from "node:fs";
import path from "node:path";
import { imageSize } from "image-size";
import Image from "next/image";

interface ImageProps {
  /** Path inside `public/`, e.g. `/images/map.jpg`. */
  src: string;
  alt: string;
}

const getDimensions = (src: string) => {
  const file = path.join(process.cwd(), "public", decodeURI(src));
  const { width, height, orientation } = imageSize(fs.readFileSync(file));

  // Phone photos can be stored sideways, with a flag telling how to turn them.
  return orientation && orientation >= 5
    ? { width: height, height: width }
    : { width, height };
};

// Except on phones, the image sticks out by its corner radius (3 = 12px =
// rounded-xl), so the text lines up with where the curve ends. Change both together.
//
// Browsers that can draw squircles get one instead. Its curve starts so gently that
// it needs a 22px radius to look as round as 12px, and still visibly ends at 12px.
const CustomImage = ({ src, alt }: ImageProps) => (
  <div className="text-center sm:-mx-3">
    <Image
      src={src}
      alt={alt}
      {...getDimensions(src)}
      sizes="(min-width: 896px) 664px, (min-width: 640px) 504px, 100vw"
      className="h-auto w-full rounded-xl [corner-shape:squircle] supports-[corner-shape:squircle]:rounded-[22px]"
      style={{
        outline: "1px solid rgba(0, 0, 0, 0.07)",
        outlineOffset: "-1px",
      }}
    />
    <div className="pt-3 text-xs italic text-neutral-400/80 sm:px-3">{alt}</div>
  </div>
);

export default CustomImage;
