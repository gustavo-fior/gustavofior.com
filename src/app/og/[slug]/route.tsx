import { notFound } from "next/navigation";
import { renderPostImage } from "~/lib/og";
import { getPost, getPostSlugs } from "~/lib/posts";

// Serves /og/<post>.png, drawn once at build time.
export const dynamic = "force-static";
export const dynamicParams = false;

export const generateStaticParams = () =>
  getPostSlugs().map((slug) => ({ slug: `${slug}.png` }));

export const GET = async (
  _request: Request,
  { params }: RouteContext<"/og/[slug]">,
) => {
  const { slug } = await params;
  const post = getPost(slug.replace(/\.png$/, ""));
  if (!post) notFound();

  return renderPostImage(post.title);
};
