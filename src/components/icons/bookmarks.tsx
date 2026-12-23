import { BookmarkIcon, type LucideProps } from "lucide-react";

// Lucide draws these marks underneath the bookmark, so filling it hides them.
// Passing them as children draws them on top.

export const BookmarkPlusIcon = (props: LucideProps) => (
  <BookmarkIcon {...props}>
    <path d="M12 7v6" />
    <path d="M15 10H9" />
  </BookmarkIcon>
);

export const BookmarkXIcon = (props: LucideProps) => (
  <BookmarkIcon {...props}>
    <path d="m14.5 7.5-5 5" />
    <path d="m9.5 7.5 5 5" />
  </BookmarkIcon>
);
