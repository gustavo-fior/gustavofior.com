import BooksGrid from "~/components/books/books-grid";
import { createMetadata } from "~/lib/metadata";

export const metadata = createMetadata({ path: "/books" });

export default function BooksPage() {
  return <BooksGrid />;
}
