import type { MDXComponents } from "mdx/types";
import {
  Children,
  type ComponentProps,
  isValidElement,
  type ReactNode,
} from "react";
import Code from "~/components/md/Code";
import CustomImage from "~/components/md/CustomImage";
import H1 from "~/components/md/H1";
import H2 from "~/components/md/H2";
import H3 from "~/components/md/H3";
import H4 from "~/components/md/H4";
import Hr from "~/components/md/Hr";
import Italic from "~/components/md/Italic";
import Li from "~/components/md/Li";
import LinkText from "~/components/md/LinkText";
import OrderedList from "~/components/md/Ol";
import P from "~/components/md/P";
import Quote from "~/components/md/Quote";
import Strong from "~/components/md/Strong";
import UnorderedList from "~/components/md/Ul";
import { TextHighlighter } from "~/components/text-highlighter";

// MDX wraps the highlighted text in a paragraph. The browser splits a paragraph
// out of the highlight span, which leaves the marker on the surrounding
// whitespace instead of the words, so unwrap it here.
const Highlight = ({
  children,
  ...props
}: ComponentProps<typeof TextHighlighter>) => {
  const nodes = Children.toArray(children).filter(
    (node) => !(typeof node === "string" && node.trim() === ""),
  );
  const [node] = nodes;

  if (
    nodes.length === 1 &&
    isValidElement<{ children?: ReactNode }>(node) &&
    node.type === P
  ) {
    return <TextHighlighter {...props}>{node.props.children}</TextHighlighter>;
  }

  return <TextHighlighter {...props}>{children}</TextHighlighter>;
};

const components = {
  h1: H1,
  h2: H2,
  h3: H3,
  h4: H4,
  strong: Strong,
  em: Italic,
  li: Li,
  p: P,
  a: LinkText,
  blockquote: Quote,
  ul: UnorderedList,
  ol: OrderedList,
  img: CustomImage,
  pre: Code,
  hr: Hr,
  TextHighlighter: Highlight,
} as MDXComponents;

export const useMDXComponents = (): MDXComponents => components;
