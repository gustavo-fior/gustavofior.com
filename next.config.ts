import createMDX from "@next/mdx";
import { withDialKit } from "dialkit/next";
import type { NextConfig } from "next";
import { books } from "./src/data/books";

const bookCoverHosts = [
  ...new Set(books.map((book) => new URL(book.coverImageUrl).hostname)),
];

const nextConfig: NextConfig = {
  async redirects() {
    return [
      // Posts used to live one level deeper.
      {
        source: "/blog/post/:slug",
        destination: "/blog/:slug",
        permanent: true,
      },
      // The OG images used to be rendered by edge functions at these URLs.
      { source: "/api/og", destination: "/og.png", permanent: true },
      { source: "/api/post/og", destination: "/og.png", permanent: true },
    ];
  },
  images: {
    formats: ["image/avif", "image/webp"],
    remotePatterns: bookCoverHosts.map((hostname) => ({
      protocol: "https",
      hostname,
    })),
  },
};

// Plugins are named by string because Turbopack can't receive functions.
const withMDX = createMDX({
  options: {
    remarkPlugins: ["remark-frontmatter"],
    rehypePlugins: [["@shikijs/rehype", { theme: "github-light" }]],
  },
});

export default withDialKit(withMDX(nextConfig));
