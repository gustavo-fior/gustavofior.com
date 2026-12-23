import fs from "node:fs";
import path from "node:path";
import matter from "gray-matter";

export interface PostMetadata {
  title: string;
  description: string;
  date: string;
  emoji: string;
  slug: string;
}

const postsDirectory = path.join(process.cwd(), "src", "posts");

/** The file name is the slug, so the URL always matches the file. */
export const getPostSlugs = () =>
  fs
    .readdirSync(postsDirectory)
    .filter((fileName) => fileName.endsWith(".mdx"))
    .map((fileName) => fileName.replace(/\.mdx$/, ""));

export const getPost = (slug: string): PostMetadata | null => {
  if (!getPostSlugs().includes(slug)) return null;

  const file = fs.readFileSync(
    path.join(postsDirectory, `${slug}.mdx`),
    "utf8",
  );
  const { data } = matter(file);

  return {
    ...(data as Omit<PostMetadata, "slug">),
    slug,
  };
};

/** Every post, newest first. */
export const getPosts = () =>
  getPostSlugs()
    .map(getPost)
    .filter((post) => post !== null)
    .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
