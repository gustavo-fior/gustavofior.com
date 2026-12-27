import type { MetadataRoute } from "next";
import { SITE_URL } from "~/lib/metadata";
import { getPosts } from "~/lib/posts";

export default function sitemap(): MetadataRoute.Sitemap {
  return [
    { url: SITE_URL },
    { url: `${SITE_URL}/blog` },
    { url: `${SITE_URL}/books` },
    ...getPosts().map((post) => ({
      url: `${SITE_URL}/blog/${post.slug}`,
      lastModified: new Date(post.date),
    })),
  ];
}
