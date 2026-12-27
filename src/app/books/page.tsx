import BooksGrid from "~/components/books/books-grid";
import { createMetadata, SITE_NAME } from "~/lib/metadata";

export const metadata = createMetadata({
  path: "/books",
  title: `Books | ${SITE_NAME}`,
  shareTitle: "Gustavo's books",
  description: "What I've read, what I'm reading, and what's next",
});

export default function BooksPage() {
  return <BooksGrid />;
}
