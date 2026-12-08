// Generates the Open Graph images as static files in public/ at build time,
// so no edge function has to render them on request.
//   public/og.png            -> site-wide image
//   public/og/<slug>.png     -> one per blog post
import { ImageResponse } from "@vercel/og";
import matter from "gray-matter";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const postsDir = path.join(root, "src", "posts");
const outDir = path.join(root, "public", "og");

const medium = fs.readFileSync(path.join(root, "assets", "Gelasio-Medium.ttf"));
const regular = fs.readFileSync(
  path.join(root, "assets", "Gelasio-Regular.ttf")
);

const el = (style, children) => ({
  type: "div",
  props: { style, children },
});

const render = async (element, font, weight) => {
  const response = new ImageResponse(element, {
    width: 1200,
    height: 630,
    fonts: [{ name: "Gelasio", data: font, style: "normal", weight }],
  });
  return Buffer.from(await response.arrayBuffer());
};

const siteImage = () =>
  el(
    {
      background: "#f5f5f5",
      height: "100%",
      width: "100%",
      display: "flex",
      alignItems: "flex-start",
      justifyContent: "center",
      flexDirection: "column",
      flexWrap: "nowrap",
    },
    el(
      {
        display: "flex",
        flexDirection: "column",
        marginLeft: 96,
        marginTop: 280,
      },
      el(
        {
          fontSize: 96,
          fontFamily: "Gelasio",
          fontWeight: 500,
          color: "#000000",
          lineHeight: 1.4,
          whiteSpace: "pre-wrap",
        },
        "Gustavo Fior"
      )
    )
  );

const postImage = (title) =>
  el(
    {
      background: "#f5f5f5",
      height: "100%",
      width: "100%",
      display: "flex",
      alignItems: "flex-start",
      justifyContent: "flex-end",
      flexDirection: "column",
      flexWrap: "nowrap",
      padding: 96,
    },
    el(
      { display: "flex", flexDirection: "column", width: "100%" },
      el(
        {
          fontSize: 96,
          fontFamily: "Gelasio",
          fontWeight: 400,
          color: "#000000",
          lineHeight: 1.05,
          whiteSpace: "pre-wrap",
        },
        title.length > 60 ? title.slice(0, 60) + "..." : title
      )
    )
  );

fs.mkdirSync(outDir, { recursive: true });

fs.writeFileSync(
  path.join(root, "public", "og.png"),
  await render(siteImage(), medium, 500)
);

const posts = fs.readdirSync(postsDir).filter((f) => f.endsWith(".mdx"));

for (const file of posts) {
  const { data } = matter(fs.readFileSync(path.join(postsDir, file), "utf8"));
  const slug = file.replace(/\.mdx$/, "");
  const title = typeof data.title === "string" ? data.title : "Some blog post by";
  fs.writeFileSync(
    path.join(outDir, `${slug}.png`),
    await render(postImage(title), regular, 400)
  );
}

console.log(`Generated og.png and ${posts.length} post images`);
