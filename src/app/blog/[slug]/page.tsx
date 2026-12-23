import type { Metadata } from "next";
import { notFound } from "next/navigation";
import PostHeader from "~/components/posts/post-header";
import { createMetadata, SITE_NAME } from "~/lib/metadata";
import { getPost, getPostSlugs } from "~/lib/posts";

export const dynamicParams = false;

export const generateStaticParams = () =>
  getPostSlugs().map((slug) => ({ slug }));

export async function generateMetadata({
  params,
}: PageProps<"/blog/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const post = getPost(slug);
  if (!post) notFound();

  return createMetadata({
    path: `/blog/${slug}`,
    title: `${post.title} | ${SITE_NAME}`,
    shareTitle: post.title,
    description: post.description,
    image: `/og/${slug}.png`,
  });
}

export default async function PostPage({ params }: PageProps<"/blog/[slug]">) {
  const { slug } = await params;
  const post = getPost(slug);
  if (!post) notFound();

  const { default: Content } = await import(`~/posts/${slug}.mdx`);

  return (
    <article className="flex flex-col pb-48">
      <PostHeader title={post.title} date={post.date} emoji={post.emoji} />
      <Content />
    </article>
  );
}
