"use client";

import { useAtom, useAtomValue } from "jotai";
import { BookmarkCheckIcon, BookmarkIcon, XIcon } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { filtersAtom, isBooksFilterOpenAtom } from "~/utils/atoms";
import { BookmarkHeartIcon } from "../icons/bookmark-heart";
import { BookmarkPlusIcon, BookmarkXIcon } from "../icons/bookmarks";

export default function Filters() {
  const [selectedStatus, setSelectedStatus] = useAtom(filtersAtom);
  const isOpen = useAtomValue(isBooksFilterOpenAtom);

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
          className="grid grid-cols-3 overflow-hidden md:flex md:w-40 md:flex-col md:gap-2"
        >
          <button
            type="button"
            onClick={() => {
              selectedStatus === "READ"
                ? setSelectedStatus(null)
                : setSelectedStatus("READ");
            }}
            className={`flex w-fit select-none items-center gap-[5px] text-[12px] max-md:py-2 tracking-[0.01em] text-emerald-500 transition-opacity hover:opacity-70 ${
              selectedStatus === "READ" || selectedStatus === null
                ? "opacity-100"
                : "opacity-50 "
            }`}
          >
            <BookmarkCheckIcon
              className="mr-px size-3 fill-emerald-200"
              strokeWidth={2}
            />
            Read
            <AnimatePresence>
              {selectedStatus === "READ" && (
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
              selectedStatus === "READING"
                ? setSelectedStatus(null)
                : setSelectedStatus("READING")
            }
            className={`flex w-fit select-none items-center gap-[5px] text-[12px] max-md:py-2  tracking-[0.01em] text-orange-500 transition-opacity hover:opacity-70 ${
              selectedStatus === "READING" || selectedStatus === null
                ? "opacity-100"
                : "opacity-50 "
            }`}
          >
            <BookmarkIcon
              className="mr-px size-3 fill-orange-200"
              strokeWidth={2}
            />
            Reading
            <AnimatePresence>
              {selectedStatus === "READING" && (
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
              selectedStatus === "BUY"
                ? setSelectedStatus(null)
                : setSelectedStatus("BUY")
            }
            className={`flex w-fit select-none items-center gap-[5px] text-[12px] max-md:py-2  tracking-[0.01em] text-sky-500 transition-opacity hover:opacity-70 ${
              selectedStatus === "BUY" || selectedStatus === null
                ? "opacity-100"
                : "opacity-50 "
            }`}
          >
            <BookmarkPlusIcon
              className="mr-px size-3 fill-sky-200"
              strokeWidth={2}
            />
            Buy
            <AnimatePresence>
              {selectedStatus === "BUY" && (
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
              selectedStatus === "WILL_READ"
                ? setSelectedStatus(null)
                : setSelectedStatus("WILL_READ")
            }
            className={`flex w-fit select-none items-center gap-[5px] text-[12px] max-md:py-2  tracking-[0.01em] text-amber-500 transition-opacity hover:opacity-70 ${
              selectedStatus === "WILL_READ" || selectedStatus === null
                ? "opacity-100"
                : "opacity-50 "
            }`}
          >
            <BookmarkIcon
              className="mr-px size-3 fill-amber-200"
              strokeWidth={2}
            />
            Will Read
            <AnimatePresence>
              {selectedStatus === "WILL_READ" && (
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
              selectedStatus === "LOST"
                ? setSelectedStatus(null)
                : setSelectedStatus("LOST")
            }
            className={`flex w-fit select-none items-center gap-[5px] text-[12px] max-md:py-2  tracking-[0.01em] text-red-500 transition-opacity hover:opacity-70 ${
              selectedStatus === "LOST" || selectedStatus === null
                ? "opacity-100"
                : "opacity-50 "
            }`}
          >
            <BookmarkXIcon
              className="mr-px size-3 fill-red-200"
              strokeWidth={2}
            />
            Dropped
            <AnimatePresence>
              {selectedStatus === "LOST" && (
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
              selectedStatus === "LOVE"
                ? setSelectedStatus(null)
                : setSelectedStatus("LOVE")
            }
            className={`flex w-fit select-none items-center gap-[5px] text-[12px] max-md:py-2  tracking-[0.01em] text-pink-500 transition-opacity hover:opacity-70 ${
              selectedStatus === "LOVE" || selectedStatus === null
                ? "opacity-100"
                : "opacity-50 "
            }`}
          >
            <BookmarkHeartIcon className="mr-px" color="pink" />
            Rafa&apos;s
            <AnimatePresence>
              {selectedStatus === "LOVE" && (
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
        </motion.div>
      )}
    </AnimatePresence>
  );
}
