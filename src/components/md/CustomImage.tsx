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

const CustomImage = ({ src, alt }: ImageProps) => (
  <div className="text-center">
    <Image
      src={src}
      alt={alt}
      {...getDimensions(src)}
      sizes="(min-width: 768px) 640px, 100vw"
      className="h-auto w-full rounded-xl"
      style={{
        outline: "1px solid rgba(0, 0, 0, 0.05)",
        outlineOffset: "-1px",
      }}
    />
    <div className="pt-3 text-xs italic text-neutral-400/80">{alt}</div>
  </div>
);

export default CustomImage;
