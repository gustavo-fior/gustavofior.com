import { ArrowUpRight } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { getGoogleFavicon } from "~/utils/google-favicon";

interface LinkTextProps {
  href?: string;
  hasIconBorder?: boolean;
  children?: React.ReactNode;
}

// On hover the icon drifts off to the top right and an arrow follows it in. Both
// share the icon's box, so the text around never moves. Motion is in globals.css.
const LinkText = ({
  children,
  href = "",
  hasIconBorder = false,
}: LinkTextProps) => (
  <Link href={href} target="_blank" className="link-text group inline-block">
    {href.startsWith("http") && (
      <span className="relative mr-1.5 mb-[3px] ml-[3px] inline-block size-3 align-middle">
        <Image
          src={getGoogleFavicon(href)}
          alt=""
          width={12}
          height={12}
          unoptimized
          className={`link-icon my-0 block size-3 rounded-xs ${
            hasIconBorder ? "outline-1 -outline-offset-1 outline-black/16" : ""
          }`}
        />
        <ArrowUpRight
          aria-hidden
          strokeWidth={2.2}
          className="link-arrow absolute inset-0 size-3 text-neutral-500"
        />
      </span>
    )}

    <span className="inline-block text-neutral-800 underline decoration-neutral-300 decoration-1 underline-offset-2 transition-[text-decoration-color] duration-200 ease-out group-hover:decoration-neutral-500">
      {children}
    </span>
  </Link>
);

export default LinkText;
