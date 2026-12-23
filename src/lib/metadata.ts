import type { Metadata } from "next";

export const SITE_NAME = "Gustavo Fior";
export const SITE_URL = "https://www.gustavofior.com";
export const SITE_DESCRIPTION = "Brazilian technologist";

interface PageMetadata {
  /** Page address, starting with a slash. */
  path: string;
  title?: string;
  /** Title on shared links, when it differs from the tab title. */
  shareTitle?: string;
  description?: string;
  image?: string;
}

export const createMetadata = ({
  path,
  title = SITE_NAME,
  shareTitle = title,
  description = SITE_DESCRIPTION,
  image = "/og.png",
}: PageMetadata): Metadata => ({
  metadataBase: new URL(SITE_URL),
  title,
  description,
  alternates: { canonical: path },
  icons: { icon: "/favicon.ico" },
  openGraph: {
    title: shareTitle,
    description,
    type: "website",
    url: path,
    siteName: SITE_NAME,
    images: [{ url: image, width: 1200, height: 630 }],
  },
  twitter: {
    card: "summary_large_image",
    title: shareTitle,
    description,
    images: [image],
  },
});
