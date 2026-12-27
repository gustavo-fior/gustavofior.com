import sharp from "sharp";
import { getGoogleFavicon } from "~/utils/google-favicon";

/**
 * Whether a site's icon fills its square, so a border around it follows its
 * shape. A circle, a rounded tile or a loose mark has all four corners clear,
 * and the border would show beside it instead.
 *
 * Same rule as the sender logos in the email client (`LogoImage` in
 * `Avatars.swift`).
 */
export const canHaveBorder = async (href: string): Promise<boolean> => {
  try {
    const response = await fetch(getGoogleFavicon(href), {
      cache: "force-cache",
      signal: AbortSignal.timeout(5000),
    });
    if (!response.ok) return false;

    const { data, info } = await sharp(await response.arrayBuffer())
      .ensureAlpha()
      .raw()
      .toBuffer({ resolveWithObject: true });
    const { width, height, channels } = info;
    const corners = [0, width - 1, width * (height - 1), width * height - 1];

    return corners.some((pixel) => (data[pixel * channels + 3] ?? 0) >= 32);
  } catch {
    // The icon is decoration: without it, the link just goes without a border.
    return false;
  }
};
