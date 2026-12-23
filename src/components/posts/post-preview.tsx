import { ArrowRight } from "lucide-react";
import Link from "next/link";

type PostPreviewProps = {
  title: string;
  description: string;
  date: string;
  slug: string;
  showDate?: boolean;
};

const PostPreview = ({
  title,
  description,
  date,
  slug,
  showDate = true,
}: PostPreviewProps) => {
  return (
    <Link href={`/blog/${slug}`} className="block w-full">
      <div className="group flex justify-between pb-6">
        <div className="flex flex-col gap-1">
          <div className="flex items-center">
            <h2 className="text-base transition ease-in-out group-hover:text-neutral-500">
              {title}
            </h2>
            <ArrowRight
              className="arrow-reveal h-2.5 text-neutral-400"
              strokeWidth={2.6}
            />
          </div>
          <p className="max-w-lg text-sm  tracking-[0.01em] text-neutral-400">
            {description}
          </p>
        </div>
        {showDate && (
          <p className="hidden min-w-fit text-xs  tabular-nums tracking-tighter text-neutral-400/50 md:block">
            {new Date(date).toLocaleString("en-US", { month: "2-digit" })}/
            {new Date(date).getFullYear()}
          </p>
        )}
      </div>
    </Link>
  );
};

export default PostPreview;
