import PostPreview from "~/components/posts/post-preview";
import { createMetadata } from "~/lib/metadata";
import { getPosts } from "~/lib/posts";

export const metadata = createMetadata({
  path: "/blog",
  shareTitle: "Gustavo's posts",
  description: "Just some thoughts",
});

export default function BlogPage() {
  return (
    <ul className="flex flex-col pb-48">
      {getPosts().map((post) => (
        <li key={post.slug}>
          <PostPreview
            title={post.title}
            description={post.description}
            date={post.date}
            slug={post.slug}
          />
        </li>
      ))}
    </ul>
  );
}
