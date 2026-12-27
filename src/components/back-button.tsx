"use client";

import { useAtom, useAtomValue } from "jotai";
import {
  ArrowDownUpIcon,
  LanguagesIcon,
  ListFilterIcon,
  Redo2Icon,
} from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";
import { filtersAtom, isBooksFilterOpenAtom, sortsAtom } from "~/utils/atoms";
import { useIsMobile } from "~/utils/is-mobile";
import Filters from "./books/filters";
import Languages from "./books/languages";
import { MenuPanel } from "./books/menu";
import Sorts from "./books/sorts";

const BackButton = () => {
  const pathname = usePathname();
  const router = useRouter();
  const isMobile = useIsMobile();
  const [isFiltersOpen, setIsFiltersOpen] = useAtom(isBooksFilterOpenAtom);
  const [isSortsOpen, setIsSortsOpen] = useState(false);
  const [isLanguagesOpen, setIsLanguagesOpen] = useState(false);

  const hasFilter = useAtomValue(filtersAtom) !== null;
  const hasSort = useAtomValue(sortsAtom) !== null;

  const closeMenus = () => {
    setIsFiltersOpen(false);
    setIsSortsOpen(false);
    setIsLanguagesOpen(false);
  };

  const handleBackFromBooks = () => {
    // Close all menus and navigate immediately
    // Animations will play during the navigation transition
    closeMenus();
    router.push("/");
  };

  if (isMobile && pathname !== "/" && pathname !== "/books") {
    return (
      <div className="pb-6 pt-0">
        <Link
          href={pathname.startsWith("/blog/") ? "/blog" : "/"}
          className="group flex items-center gap-2 text-neutral-400 transition-all ease-in-out hover:text-neutral-500"
        >
          <Redo2Icon
            className="size-3 -translate-y-[0.5px] rotate-180 -scale-y-100 cursor-pointer text-xl"
            strokeWidth={2}
          />
          <span className="text-sm tracking-[0.01em]">Back</span>
        </Link>
      </div>
    );
  }

  if (isMobile && pathname === "/books") {
    // One menu at a time, so the books stay in view.
    const menus = [
      {
        label: "Filters",
        Icon: ListFilterIcon,
        iconClassName: "-translate-y-[0.5px]",
        isOpen: isFiltersOpen,
        setIsOpen: setIsFiltersOpen,
        isActive: hasFilter,
      },
      {
        label: "Sort",
        Icon: ArrowDownUpIcon,
        iconClassName: "",
        isOpen: isSortsOpen,
        setIsOpen: setIsSortsOpen,
        isActive: hasSort,
      },
      {
        label: "Lang",
        Icon: LanguagesIcon,
        iconClassName: "",
        isOpen: isLanguagesOpen,
        setIsOpen: setIsLanguagesOpen,
        isActive: false,
      },
    ];

    return (
      <div className="pb-9 pt-0">
        <div className="flex items-center justify-between">
          <Link
            href="/"
            onClick={closeMenus}
            className="group flex items-center gap-2 text-neutral-400 transition-all ease-in-out hover:text-neutral-500"
          >
            <Redo2Icon
              className="size-3 -translate-y-[0.5px] rotate-180 -scale-y-100 cursor-pointer text-xl"
              strokeWidth={2}
            />
            <span className="text-sm tracking-[0.01em]">Back</span>
          </Link>
          <div className="flex items-center gap-5">
            {menus.map(
              ({ label, Icon, iconClassName, isOpen, setIsOpen, isActive }) => (
                <button
                  key={label}
                  type="button"
                  aria-expanded={isOpen}
                  onClick={() => {
                    closeMenus();
                    setIsOpen(!isOpen);
                  }}
                  className={`relative flex items-center gap-2 transition-colors before:absolute before:-inset-x-2.5 before:-inset-y-3 ${
                    isOpen || isActive ? "text-neutral-700" : "text-neutral-400"
                  }`}
                >
                  <Icon className={`size-3 ${iconClassName}`} strokeWidth={2} />
                  <span className="text-sm tracking-[0.01em]">{label}</span>
                </button>
              ),
            )}
          </div>
        </div>
        <MenuPanel>
          <Filters />
          <Sorts isOpen={isSortsOpen} />
          <Languages isOpen={isLanguagesOpen} />
        </MenuPanel>
      </div>
    );
  }

  if (pathname === "/books") {
    return (
      <AnimatePresence>
        {pathname === "/books" && (
          <div className="sticky top-0 pb-4 pt-0 md:fixed md:left-[calc(50%-26rem)] md:top-[5.2rem] md:pb-0 md:pt-0 lg:left-[calc(50%-29rem)]">
            <motion.div
              initial={{ opacity: 0, x: 4, filter: "blur(4px)" }}
              animate={{ opacity: 1, x: 0, filter: "blur(0px)" }}
              exit={{ opacity: 0, x: 4, filter: "blur(4px)" }}
              transition={{ duration: 0.25, ease: "easeInOut" }}
            >
              <button
                type="button"
                onClick={handleBackFromBooks}
                className="group flex cursor-pointer items-center gap-2 text-neutral-400 transition-all ease-in-out hover:text-neutral-500"
              >
                <Redo2Icon
                  className="size-3 -translate-y-[0.5px] rotate-180 -scale-y-100 cursor-pointer text-xl"
                  strokeWidth={2}
                />
                <span className="text-sm  tracking-[0.01em]">Back</span>
              </button>
            </motion.div>
            <motion.div
              initial={{ opacity: 0, x: 4, filter: "blur(4px)" }}
              animate={{ opacity: 1, x: 0, filter: "blur(0px)" }}
              exit={{ opacity: 0, x: 4, filter: "blur(4px)" }}
              transition={{ duration: 0.25, ease: "easeInOut", delay: 0.1 }}
              className="pt-6"
            >
              <button
                type="button"
                onClick={() => setIsFiltersOpen(!isFiltersOpen)}
                className={`group flex cursor-pointer items-center gap-2 ${
                  isFiltersOpen ? "text-neutral-400" : "text-neutral-400"
                } transition-all ease-in-out hover:text-neutral-500`}
              >
                <ListFilterIcon
                  className="size-3 -translate-y-[0.5px]"
                  strokeWidth={2}
                />
                <span className="text-sm  tracking-[0.01em]">Filters</span>
              </button>
            </motion.div>
            <Filters />
            <motion.div
              initial={{ opacity: 0, x: 4, filter: "blur(4px)" }}
              animate={{ opacity: 1, x: 0, filter: "blur(0px)" }}
              exit={{ opacity: 0, x: 4, filter: "blur(4px)" }}
              transition={{ duration: 0.25, ease: "easeInOut", delay: 0.2 }}
              className="pt-6"
            >
              <button
                type="button"
                onClick={() => setIsSortsOpen(!isSortsOpen)}
                className={`group flex cursor-pointer items-center gap-2 ${
                  isSortsOpen ? "text-neutral-400" : "text-neutral-400"
                } transition-all ease-in-out hover:text-neutral-500`}
              >
                <ArrowDownUpIcon className="size-3" strokeWidth={2} />
                <span className="text-sm  tracking-[0.01em]">Sort</span>
              </button>
            </motion.div>
            <Sorts isOpen={isSortsOpen} />
            <motion.div
              initial={{ opacity: 0, x: 4, filter: "blur(4px)" }}
              animate={{ opacity: 1, x: 0, filter: "blur(0px)" }}
              exit={{ opacity: 0, x: 4, filter: "blur(4px)" }}
              transition={{ duration: 0.25, ease: "easeInOut", delay: 0.3 }}
              className="pt-6"
            >
              <button
                type="button"
                onClick={() => setIsLanguagesOpen(!isLanguagesOpen)}
                className={`group flex cursor-pointer items-center gap-2 ${
                  isLanguagesOpen ? "text-neutral-400" : "text-neutral-400"
                } transition-all ease-in-out hover:text-neutral-500`}
              >
                <LanguagesIcon className="size-3" strokeWidth={2} />
                <span className="text-sm  tracking-[0.01em]">Lang</span>
              </button>
            </motion.div>
            <Languages isOpen={isLanguagesOpen} />
          </div>
        )}
      </AnimatePresence>
    );
  }

  return (
    <AnimatePresence>
      {pathname !== "/" && (
        <motion.div
          initial={{ opacity: 0, x: 4, filter: "blur(4px)" }}
          animate={{ opacity: 1, x: 0, filter: "blur(0px)" }}
          exit={{ opacity: 0, x: 4, filter: "blur(4px)" }}
          transition={{ duration: 0.25, ease: "easeInOut" }}
          className={`sticky top-0 pb-4 pt-0 md:fixed md:left-[calc(50%-26rem)] md:pb-0 md:pt-0 lg:left-[calc(50%-29rem)] ${
            // Same spot on the list and the posts, so it doesn't move between them.
            pathname.startsWith("/blog") ? "md:top-20" : "md:top-[5.2rem]"
          }`}
        >
          <Link
            href={pathname.startsWith("/blog/") ? "/blog" : "/"}
            className="group flex items-center gap-2 text-neutral-400 transition-all ease-in-out hover:text-neutral-500"
          >
            <Redo2Icon
              className="size-3 -translate-y-[0.5px] rotate-180 -scale-y-100 cursor-pointer text-xl"
              strokeWidth={2}
            />
            <span className="text-sm  tracking-[0.01em]">Back</span>
          </Link>
        </motion.div>
      )}
    </AnimatePresence>
  );
};

export default BackButton;
