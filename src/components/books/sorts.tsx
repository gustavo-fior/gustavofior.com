"use client";

import { useAtom } from "jotai";
import {
  ArrowDownAzIcon,
  ArrowDownZaIcon,
  ThumbsDownIcon,
  ThumbsUpIcon,
  XIcon,
} from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { sortsAtom } from "~/utils/atoms";

export default function Sorts({ isOpen }: { isOpen: boolean }) {
  const [selectedSort, setSelectedSort] = useAtom(sortsAtom);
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
          className="grid grid-cols-4 overflow-hidden md:flex md:flex-col md:gap-2 md:overflow-visible"
        >
          <button
            type="button"
            onClick={() =>
              selectedSort === "BEST"
                ? setSelectedSort(null)
                : setSelectedSort("BEST")
            }
            className={`flex w-fit select-none items-center gap-[5px] text-[12px] max-md:py-2  tracking-[0.01em] text-neutral-400 transition-opacity hover:opacity-70 ${
              selectedSort === "BEST" || selectedSort === null
                ? "opacity-100"
                : "opacity-50 "
            }`}
          >
            <ThumbsUpIcon
              className="mr-px size-3 fill-neutral-200"
              strokeWidth={2}
            />
            Best
            <AnimatePresence>
              {selectedSort === "BEST" && (
                <motion.div
                  initial={{ opacity: 0, x: -4, filter: "blur(4px)" }}
                  animate={{ opacity: 1, x: 0, filter: "blur(0px)" }}
                  exit={{ opacity: 0, x: -4, filter: "blur(4px)" }}
                  transition={{ duration: 0.2, ease: "easeInOut" }}
                >
                  <XIcon className="ml-px mt-0.5 size-3 text-neutral-400 transition-all ease-in-out group-hover:text-neutral-500" />
                </motion.div>
              )}
            </AnimatePresence>
          </button>
          <button
            type="button"
            onClick={() =>
              selectedSort === "WORST"
                ? setSelectedSort(null)
                : setSelectedSort("WORST")
            }
            className={`flex w-fit select-none items-center gap-[5px] text-[12px] max-md:py-2  tracking-[0.01em] text-neutral-400 transition-opacity hover:opacity-70 ${
              selectedSort === "WORST" || selectedSort === null
                ? "opacity-100"
                : "opacity-50 "
            }`}
          >
            <ThumbsDownIcon
              className="mr-px size-3 fill-neutral-200"
              strokeWidth={2}
            />
            Worst
            <AnimatePresence>
              {selectedSort === "WORST" && (
                <motion.div
                  initial={{ opacity: 0, x: -4, filter: "blur(4px)" }}
                  animate={{ opacity: 1, x: 0, filter: "blur(0px)" }}
                  exit={{ opacity: 0, x: -4, filter: "blur(4px)" }}
                  transition={{ duration: 0.2, ease: "easeInOut" }}
                >
                  <XIcon className="ml-px mt-0.5 size-3 text-neutral-400 transition-all ease-in-out group-hover:text-neutral-500" />
                </motion.div>
              )}
            </AnimatePresence>
          </button>
          <button
            type="button"
            onClick={() =>
              selectedSort === "ABC"
                ? setSelectedSort(null)
                : setSelectedSort("ABC")
            }
            className={`flex w-fit select-none items-center gap-[5px] text-[12px] max-md:py-2  tracking-[0.01em] text-neutral-400 transition-opacity hover:opacity-70 ${
              selectedSort === "ABC" || selectedSort === null
                ? "opacity-100"
                : "opacity-50 "
            }`}
          >
            <ArrowDownAzIcon className="mr-px size-3" strokeWidth={2} />
            ABC
            <AnimatePresence>
              {selectedSort === "ABC" && (
                <motion.div
                  initial={{ opacity: 0, x: -4, filter: "blur(4px)" }}
                  animate={{ opacity: 1, x: 0, filter: "blur(0px)" }}
                  exit={{ opacity: 0, x: -4, filter: "blur(4px)" }}
                  transition={{ duration: 0.2, ease: "easeInOut" }}
                >
                  <XIcon className="ml-px mt-0.5 size-3 text-neutral-400 transition-all ease-in-out group-hover:text-neutral-500" />
                </motion.div>
              )}
            </AnimatePresence>
          </button>
          <button
            type="button"
            onClick={() =>
              selectedSort === "ZXY"
                ? setSelectedSort(null)
                : setSelectedSort("ZXY")
            }
            className={`flex w-fit select-none items-center gap-[5px] text-[12px] max-md:py-2  tracking-[0.01em] text-neutral-400 transition-opacity hover:opacity-70 ${
              selectedSort === "ZXY" || selectedSort === null
                ? "opacity-100"
                : "opacity-50 "
            }`}
          >
            <ArrowDownZaIcon className="mb-px mr-px size-3" strokeWidth={2.3} />
            ZXY
            <AnimatePresence>
              {selectedSort === "ZXY" && (
                <motion.div
                  initial={{ opacity: 0, x: -4, filter: "blur(4px)" }}
                  animate={{ opacity: 1, x: 0, filter: "blur(0px)" }}
                  exit={{ opacity: 0, x: -4, filter: "blur(4px)" }}
                  transition={{ duration: 0.2, ease: "easeInOut" }}
                >
                  <XIcon className="ml-px mt-0.5  size-3 text-neutral-400 transition-all ease-in-out group-hover:text-neutral-500" />
                </motion.div>
              )}
            </AnimatePresence>
          </button>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
