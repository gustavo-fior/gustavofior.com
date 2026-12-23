"use client";

import { AnimatePresence, motion } from "motion/react";
import { type ReactNode, useEffect, useRef, useState } from "react";
import { useIsMobile } from "~/utils/is-mobile";

/**
 * On phones the menus share this one spot. Only its height moves, and nothing is
 * clipped, so options never get sliced while switching between menus.
 */
export function MenuPanel({ children }: { children: ReactNode }) {
  const contentRef = useRef<HTMLDivElement>(null);
  const [height, setHeight] = useState(0);

  useEffect(() => {
    const content = contentRef.current;
    if (!content) return;
    const observer = new ResizeObserver(() => setHeight(content.offsetHeight));
    observer.observe(content);
    return () => observer.disconnect();
  }, []);

  return (
    <motion.div
      initial={false}
      animate={{ height }}
      transition={{ duration: 0.4, type: "spring", bounce: 0 }}
    >
      <div ref={contentRef} className="relative">
        {children}
      </div>
    </motion.div>
  );
}

export function MenuOptions({
  isOpen,
  className,
  children,
}: {
  isOpen: boolean;
  className: string;
  children: ReactNode;
}) {
  const isMobile = useIsMobile();

  if (isMobile) {
    return (
      // popLayout takes the leaving options out of the flow, so the new ones
      // fade in on the same spot.
      <AnimatePresence mode="popLayout">
        {isOpen && (
          <motion.div
            initial={{ opacity: 0, y: -4, filter: "blur(4px)" }}
            animate={{
              opacity: 1,
              y: 0,
              filter: "blur(0px)",
              transition: { duration: 0.2, ease: "easeOut", delay: 0.06 },
            }}
            exit={{
              opacity: 0,
              filter: "blur(4px)",
              transition: { duration: 0.12, ease: "easeOut" },
            }}
            className={`grid pt-3 ${className}`}
          >
            {children}
          </motion.div>
        )}
      </AnimatePresence>
    );
  }

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          initial={{
            opacity: 0,
            y: -4,
            filter: "blur(4px)",
            height: 0,
            marginTop: 0,
          }}
          animate={{
            opacity: 1,
            y: 0,
            filter: "blur(0px)",
            height: "auto",
            marginTop: 12,
          }}
          exit={{
            opacity: 0,
            y: -4,
            filter: "blur(4px)",
            height: 0,
            marginTop: 0,
          }}
          transition={{ duration: 0.4, type: "spring", bounce: 0 }}
          className={`flex flex-col gap-2 ${className}`}
        >
          {children}
        </motion.div>
      )}
    </AnimatePresence>
  );
}
