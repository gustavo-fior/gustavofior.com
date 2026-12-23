import type { ReactNode } from "react";

interface H3Props {
  children: ReactNode;
}

const H3 = ({ children }: H3Props) => {
  return (
    <h4 className="pb-4 pt-10 text-[14px] font-medium tracking-tight text-neutral-800">
      {children}
    </h4>
  );
};

export default H3;
