import { type RefObject, useEffect } from "react";

/** Covers rendered as eager, so they load before any JavaScript runs. */
export const EAGER_COVERS = 8;

const CONCURRENT_COVERS = 6;

function loadCover(cover: Element) {
  const pending = [...cover.querySelectorAll("img")].filter(
    (image) => !image.complete,
  );

  return Promise.all(
    pending.map(
      (image) =>
        new Promise<void>((resolve) => {
          image.addEventListener("load", () => resolve(), { once: true });
          image.addEventListener("error", () => resolve(), { once: true });
          image.loading = "eager";
        }),
    ),
  );
}

/**
 * Loads the covers from top to bottom, a few at a time, without waiting for a
 * scroll. They start as lazy, so scrolling ahead still loads what's on screen.
 * `order` is anything that changes when the displayed books do.
 */
export function useLoadCoversInOrder(
  ref: RefObject<HTMLElement | null>,
  order: string,
) {
  // biome-ignore lint/correctness/useExhaustiveDependencies: restart the queue when the books change
  useEffect(() => {
    const queue = [...(ref.current?.querySelectorAll(".book-scene") ?? [])];
    let cancelled = false;

    const work = async () => {
      while (!cancelled) {
        const cover = queue.shift();
        if (!cover) return;
        await loadCover(cover);
      }
    };
    for (let i = 0; i < CONCURRENT_COVERS; i++) work();

    return () => {
      cancelled = true;
    };
  }, [ref, order]);
}
