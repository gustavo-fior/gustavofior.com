import LinkText from "~/components/md/LinkText";
import { canHaveBorder } from "~/lib/favicon-border";

interface AProps {
  href?: string;
  children?: React.ReactNode;
}

/** Looks at the icon while the page is built, so the browser has nothing to work out. */
const A = async ({ href = "", children }: AProps) => (
  <LinkText
    href={href}
    hasIconBorder={href.startsWith("http") && (await canHaveBorder(href))}
  >
    {children}
  </LinkText>
);

export default A;
