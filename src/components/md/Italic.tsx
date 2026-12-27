import type { ReactNode } from "react";

interface ItalicProps {
  children: ReactNode;
}

const Italic = ({ children }: ItalicProps) => {
  return <span className="font-normal italic leading-relaxed">{children}</span>;
};

export default Italic;
