import { ArrowRight, ArrowUpRight } from "lucide-react";
import Link from "next/link";

interface LinkArrowProps {
  href: string;
  children: React.ReactNode;
  className?: string;
}

// The arrow always holds its space, so showing it never moves what comes next.
const arrowClassName =
  "ml-1.5 size-2.5 shrink-0 -translate-x-1 opacity-0 transition-[opacity,translate] duration-150 ease-out group-hover:translate-x-0 group-hover:opacity-100 group-focus-visible:translate-x-0 group-focus-visible:opacity-100 motion-reduce:transition-opacity";

const LinkArrow = ({ children, href, className }: LinkArrowProps) => {
  return (
    <Link
      href={href}
      target={`${
        href.startsWith("http") || href.startsWith("mailto") ? "_blank" : ""
      }`}
      className={`group flex items-center transition-all ease-in-out hover:text-neutral-500 ${
        className ?? ""
      }`}
    >
      {children}

      {href.startsWith("http") || href.startsWith("mailto") ? (
        <ArrowUpRight className={arrowClassName} strokeWidth={2.6} />
      ) : (
        <ArrowRight
          className={`${arrowClassName} text-neutral-400`}
          strokeWidth={2.6}
        />
      )}
    </Link>
  );
};

export default LinkArrow;
