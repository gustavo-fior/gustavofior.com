import type { ReactNode } from "react";

interface CodeProps {
  /** Already coloured by Shiki at build time. */
  children: ReactNode;
}

const Code = ({ children }: CodeProps) => (
  <pre
    className="my-4 w-full whitespace-pre-wrap break-words rounded-xl bg-white p-5 text-[13px]"
    style={{
      outline: "1px solid rgba(0, 0, 0, 0.05)",
      outlineOffset: "-1px",
    }}
  >
    {children}
  </pre>
);

export default Code;
