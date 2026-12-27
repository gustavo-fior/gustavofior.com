import { Children, isValidElement, type ReactNode } from "react";
import CustomImage from "./CustomImage";

interface PProps {
  children: ReactNode;
}

const P = ({ children }: PProps) => {
  // Markdown puts images inside paragraphs, but a <p> can't hold a captioned
  // image block.
  const hasImage = Children.toArray(children).some(
    (child) => isValidElement(child) && child.type === CustomImage,
  );
  const Tag = hasImage ? "div" : "p";

  return (
    <Tag className="text-pretty text-[14px] leading-[1.8] text-neutral-700">
      {children}
    </Tag>
  );
};

export default P;
