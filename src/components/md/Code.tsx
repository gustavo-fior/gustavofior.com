import type { ReactNode } from "react";

interface CodeProps {
  /** Already coloured by Shiki at build time. */
  children: ReactNode;
}

// Same shape as the images: see CustomImage for the radius and how far it sticks out.
// No `w-full` here, as a fixed width would stop the negative margins from widening it.
const Code = ({ children }: CodeProps) => (
  <pre
    className="my-4 whitespace-pre-wrap break-words rounded-xl bg-white p-5 text-[13px] [corner-shape:squircle] supports-[corner-shape:squircle]:rounded-[22px] sm:-mx-3"
    style={{
      outline: "1px solid rgba(0, 0, 0, 0.07)",
      outlineOffset: "-1px",
    }}
  >
    {children}
  </pre>
);

export default Code;
