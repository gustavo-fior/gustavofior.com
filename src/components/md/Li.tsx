import React, { type ReactNode } from "react";

interface LiProps {
  children: ReactNode;
}

const Li = ({ children }: LiProps) => {
  return (
    <li className="py-1 text-[14px] leading-relaxed text-neutral-700">
      {children}
    </li>
  );
};

export default Li;
