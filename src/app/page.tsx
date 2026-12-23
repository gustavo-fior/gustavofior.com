import Home from "~/components/home/home";
import { books } from "~/data/books";
import { getPosts } from "~/lib/posts";

export default function HomePage() {
  const topBooks = [...books]
    .sort((a, b) => (b.stars ?? 0) - (a.stars ?? 0))
    .slice(0, 4);

  return <Home posts={getPosts().slice(0, 3)} books={topBooks} />;
}
