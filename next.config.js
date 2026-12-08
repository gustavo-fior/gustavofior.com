const withMDX = require("@next/mdx")({
  extension: /\.mdx?$/,
  options: {
    remarkPlugins: [],
    rehypePlugins: [],
    providerImportSource: "@mdx-js/react",
  },
});

module.exports = withMDX({
  pageExtensions: ["js", "jsx", "ts", "tsx", "md", "mdx"],
  // The OG images used to be rendered by edge functions at these URLs.
  // They are static files now; keep old shared links from breaking.
  async redirects() {
    return [
      { source: "/api/og", destination: "/og.png", permanent: true },
      { source: "/api/post/og", destination: "/og.png", permanent: true },
    ];
  },
  images: {
    unoptimized: true,
    remotePatterns: [
      {
        protocol: "https",
        hostname: "**",
      },
    ],
  },
});
