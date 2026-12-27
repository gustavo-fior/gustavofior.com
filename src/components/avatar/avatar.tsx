"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { framePainter } from "./frames";
import {
  defaultLook,
  defaultMotion,
  type Look,
  type Motion,
  neutral,
  type Pose,
} from "./look";
import poster from "./poster.webp";

interface AvatarProps {
  alt?: string;
  className?: string;
  size?: number;
  /** Canvas pixels per side. Matches the screen when left out. */
  resolution?: number;
  look?: Partial<Look>;
  motion?: Partial<Motion>;
  /** Hold individual channels still, e.g. pose={{ smile: 1 }}. */
  pose?: Partial<Pose>;
}

const BLINK = 205;
const GUST = 2400;
const WINK = 380;
// Clicks closer together than this count as pestering.
const PESTER = 700;
const PATIENCE = 5;
const GRUDGE = 2400;
// Heavy lids first, fast asleep a little later.
const DROWSY = 30_000;
const ASLEEP = DROWSY + 2400;

// Expressions, and how many milliseconds each takes to come and go.
const MOODS = {
  wink: 42,
  doze: 420,
  annoyed: 85,
  glasses: 150,
  wet: 170,
};
type Mood = keyof typeof MOODS;
const moods = Object.keys(MOODS) as Mood[];
// What pointing at an element with data-avatar="…" brings out.
const REACTIONS: Record<string, Mood> = {
  reading: "glasses",
  surf: "wet",
};
const calm = (): Record<Mood, number> => ({
  wink: 0,
  doze: 0,
  annoyed: 0,
  glasses: 0,
  wet: 0,
});
const limit = (value: number) => Math.max(-1, Math.min(1, value));
const pulse = (elapsed: number, duration: number) =>
  elapsed < 0 || elapsed >= duration
    ? 0
    : Math.sin((Math.PI * elapsed) / duration) ** 2;
// A gust rocks the hair back and forth: a small swing, a big one, a small one.
const rock = (elapsed: number) =>
  pulse(elapsed, GUST) * (0.4 - 0.6 * Math.cos((6 * Math.PI * elapsed) / GUST));
// A wink or a splash of water brightens the smile, sleep softens it and too many
// clicks wipe it off.
const grin = (smile: number, mood: Record<Mood, number>) => {
  const happy = smile + 0.3 * mood.wink + 0.2 * mood.wet - 0.2 * mood.doze;
  return happy + (-0.45 - happy) * mood.annoyed;
};
// Anywhere from half to one and a half times the average, in milliseconds.
const around = (seconds: number) => seconds * 1000 * (0.5 + Math.random());

export default function Avatar({
  alt = "",
  className = "",
  size = 256,
  resolution,
  look,
  motion,
  pose,
}: AvatarProps) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const poke = useRef<() => void>(undefined);
  const settings = useRef({ look, motion, pose });
  const refresh = useRef<() => void>(undefined);
  // The poster is the resting pose, painted ahead of time. It covers the wait
  // for the first live frame.
  const [painted, setPainted] = useState(false);

  useEffect(() => {
    settings.current = { look, motion, pose };
    refresh.current?.();
  }, [look, motion, pose]);

  useEffect(() => {
    const element = canvas.current;
    const context = element?.getContext("2d");
    if (!element || !context) return;
    // Match the pixels really on screen, zoom included. Moving frames stop at a
    // size that keeps up; the frame shown at rest can afford more.
    let pixels = 0;
    let detail = 0;
    const measure = () => {
      const zoom = window.visualViewport?.scale ?? 1;
      const density = Math.max(
        1,
        Math.ceil(window.devicePixelRatio * zoom - 0.05),
      );
      const wanted = size * density;
      pixels =
        resolution ??
        Math.round(
          Math.max(size * Math.min(3, density), Math.min(256, wanted)),
        );
      detail =
        resolution ?? Math.round(Math.max(pixels, Math.min(384, wanted)));
    };
    measure();
    const painter = framePainter(context, () => setPainted(true));
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
    const current = { x: 0, y: 0, attention: 0 };
    const body = { yaw: 0, pitch: 0 };
    const target = { x: 0, y: 0, attention: 0 };
    let ready = false;
    let visible = false;
    let animation = 0;
    let timer = 0;
    let last = 0;
    let blinkAt = 0;
    let gustAt = 0;
    const mood = calm();
    let reaction: Mood | undefined;
    let forgetAt = 0;
    let pokes = 0;
    let pokedAt = Number.NEGATIVE_INFINITY;
    let winkUntil = 0;
    let annoyedUntil = 0;
    let activeAt = 0;

    // Where every expression is heading right now.
    const feel = (now: number) => {
      const goal = calm();
      if (forgetAt && now >= forgetAt) {
        reaction = undefined;
        forgetAt = 0;
      }
      if (reaction) goal[reaction] = 1;
      if (now < winkUntil) goal.wink = 1;
      if (now < annoyedUntil) goal.annoyed = 1;
      else if (now < pokedAt + PESTER)
        goal.annoyed = 0.25 * Math.max(0, pokes - 2);
      if (now >= activeAt + ASLEEP) goal.doze = 1;
      else if (now >= activeAt + DROWSY) goal.doze = 0.5;
      return goal;
    };

    const stop = () => {
      cancelAnimationFrame(animation);
      clearTimeout(timer);
      animation = 0;
    };
    const wake = () => {
      if (!ready || !visible || document.hidden || animation) return;
      clearTimeout(timer);
      animation = requestAnimationFrame(draw);
    };
    const draw = (now: number) => {
      animation = 0;
      if (!reduced.matches && now - last < 30) {
        timer = window.setTimeout(wake, 30 - (now - last));
        return;
      }
      const move = { ...defaultMotion, ...settings.current.motion };
      const still = reduced.matches;
      const elapsed = Math.min(48, now - last);
      last = now;
      const ease = 1 - Math.exp(-elapsed / (move.lag * 1000));
      let settling = 0;
      for (const key of ["x", "y", "attention"] as const) {
        current[key] += (target[key] - current[key]) * ease;
        if (Math.abs(target[key] - current[key]) < 0.001)
          current[key] = target[key];
        settling += Math.abs(target[key] - current[key]);
      }
      const goal = feel(now);
      for (const key of moods) {
        // Dozing off is slow, waking up is not.
        const lag = key === "doze" && !goal.doze ? 70 : MOODS[key];
        mood[key] += (goal[key] - mood[key]) * (1 - Math.exp(-elapsed / lag));
        if (Math.abs(goal[key] - mood[key]) < 0.004) mood[key] = goal[key];
        settling += Math.abs(goal[key] - mood[key]);
      }
      if (now >= blinkAt + BLINK) blinkAt = now + around(move.blinkEvery);
      if (now >= gustAt + GUST) gustAt = now + around(move.breezeEvery);
      // A setting that got shorter should not wait for the old, longer pause.
      blinkAt = Math.min(blinkAt, now + move.blinkEvery * 1500);
      gustAt = Math.min(gustAt, now + move.breezeEvery * 1500);
      if (goal.doze) blinkAt = Number.POSITIVE_INFINITY;

      // Asleep, the head comes back to the middle.
      const awake = 1 - mood.doze;
      const x = current.x * awake;
      const y = current.y * awake;
      const attention = current.attention * awake;
      const turn = move.moveHead ? move.follow : 0;
      const drift = move.moveHead ? move.sway : 0;
      const sway = drift * (1 - attention);
      const live: Pose = still
        ? neutral
        : {
            // Small turns only: the sculpt is at its best near the front, and
            // the eyes do the rest. Diagonals ease so nod and turn never stack.
            yaw:
              x * (0.17 - 0.015 * y * y) * turn +
              sway * 0.07 * Math.sin(now / 2300),
            pitch:
              y * (0.085 - 0.02 * x * x) * turn +
              sway * 0.03 * Math.sin(now / 1700) +
              0.03 * mood.doze,
            roll: x * 0.01 * turn + sway * 0.02 * Math.sin(now / 3100),
            gazeX: x * 0.85 * move.follow,
            gazeY: y * 0.85 * move.follow,
            // Relax the smile slightly when looking away.
            smile: grin(
              neutral.smile +
                0.25 * attention -
                Math.min(1, turn) * (0.11 * x * x + 0.04 * y * y),
              mood,
            ),
            blink: Math.min(1, 1.3 * pulse(now - blinkAt, BLINK)),
            breeze: move.breeze * rock(now - gustAt),
            ...mood,
          };
      // Shoulders catch up after the head. Held angles settle immediately.
      const held = settings.current.pose;
      const pose = { ...live, ...held };
      for (const axis of ["yaw", "pitch"] as const) {
        const catchUp =
          still || !move.moveHead || held?.[axis] !== undefined
            ? 1
            : 1 - Math.exp(-elapsed / 115);
        body[axis] += (pose[axis] - body[axis]) * catchUp;
        if (Math.abs(pose[axis] - body[axis]) < 0.001) body[axis] = pose[axis];
        settling += Math.abs(pose[axis] - body[axis]);
      }
      const breath =
        still || held?.pitch !== undefined
          ? 0
          : drift * 3 * Math.sin(now / 740);
      const settled = settling === 0 && drift === 0;
      const changes = [
        forgetAt,
        winkUntil,
        annoyedUntil,
        pokedAt + PESTER,
        activeAt + DROWSY,
        activeAt + ASLEEP,
      ].filter((time) => time > now);
      const next = Math.min(blinkAt, gustAt, ...changes) - now;
      const moving = !settled || next <= 0;
      painter.draw({
        settled,
        resolution: pixels,
        detail: still || !moving ? detail : undefined,
        pose,
        look: { ...defaultLook, ...settings.current.look },
        body: { ...body },
        breath,
      });
      if (still) return;

      // Sleep until the next gesture when the head has settled.
      timer = window.setTimeout(
        wake,
        moving ? 1000 / 30 - (performance.now() - now) : next,
      );
    };
    const follow = (event: PointerEvent) => {
      if (!visible || reduced.matches || event.pointerType === "touch") return;
      const box = element.getBoundingClientRect();
      const x = limit((event.clientX - box.left - box.width / 2) / 320);
      const y = limit((event.clientY - box.top - box.height / 2) / 340);
      if (target.x === x && target.y === y) return;
      target.x = x;
      target.y = y;
      target.attention = 1 - Math.min(1, Math.hypot(target.x, target.y) * 2);
      wake();
    };
    const release = () => {
      if (reduced.matches) return;
      target.x = target.y = target.attention = 0;
      reaction = undefined;
      wake();
    };
    // Any sign of life keeps him up, or wakes him with a couple of blinks.
    const stir = () => {
      const now = performance.now();
      const dozing = now >= activeAt + DROWSY;
      activeAt = now;
      if (!dozing) return;
      blinkAt = now + 420;
      wake();
    };
    const react = (element: EventTarget | null, lasting = 0) => {
      const marked =
        element instanceof Element
          ? element.closest<HTMLElement>("[data-avatar]")
          : null;
      const wanted = REACTIONS[marked?.dataset.avatar ?? ""];
      if (lasting && !wanted) return;
      forgetAt = lasting ? performance.now() + lasting : 0;
      if (reaction === wanted && !lasting) return;
      reaction = wanted;
      wake();
    };
    const point = (event: PointerEvent) => {
      if (event.pointerType !== "touch") react(event.target);
    };
    // Fingers can't hover, so a tap lasts a moment. Scrolling never gets here.
    const tap = (event: PointerEvent) => {
      if (event.pointerType === "touch") react(event.target, 2600);
    };
    const focus = (event: FocusEvent) => {
      const { target: focused } = event;
      if (focused instanceof Element && focused.matches(":focus-visible"))
        react(event.type === "focusin" ? focused : null);
    };
    poke.current = () => {
      const now = performance.now();
      pokes = now < pokedAt + PESTER ? pokes + 1 : 1;
      pokedAt = now;
      if (pokes >= PATIENCE || now < annoyedUntil) annoyedUntil = now + GRUDGE;
      else if (pokes < 3) winkUntil = now + WINK;
      else {
        winkUntil = 0;
        blinkAt = now;
      }
      wake();
    };
    const restart = () => {
      stop();
      measure();
      const now = performance.now();
      last = activeAt = now;
      blinkAt = now + 2300;
      gustAt = now + 950;
      wake();
    };
    // Zooming fires many events. Repaint once it stops.
    let zooming = 0;
    const zoomed = () => {
      clearTimeout(zooming);
      zooming = window.setTimeout(() => {
        const before = [pixels, detail].join();
        measure();
        if (before !== [pixels, detail].join()) wake();
      }, 150);
    };
    const observer = new IntersectionObserver(([entry]) => {
      visible = !!entry?.isIntersecting;
      restart();
    });
    // Let the page finish loading before fetching and starting the renderer.
    const begin = () => {
      ready = true;
      observer.observe(element);
    };
    const later = window.requestIdleCallback
      ? window.requestIdleCallback(begin, { timeout: 1500 })
      : window.setTimeout(begin, 200);
    refresh.current = wake;
    const listening = new AbortController();
    const { signal } = listening;
    const quiet = { signal, passive: true, capture: true };
    for (const sign of ["pointermove", "pointerdown", "keydown", "scroll"])
      window.addEventListener(sign, stir, quiet);
    window.addEventListener("pointermove", follow, { signal });
    window.addEventListener("resize", zoomed, { signal });
    window.visualViewport?.addEventListener("resize", zoomed, { signal });
    document.documentElement.addEventListener("pointerleave", release, {
      signal,
    });
    document.addEventListener("pointerover", point, { signal });
    document.addEventListener("pointerup", tap, { signal });
    document.addEventListener("focusin", focus, { signal });
    document.addEventListener("focusout", focus, { signal });
    document.addEventListener("visibilitychange", restart, { signal });
    reduced.addEventListener("change", restart, { signal });
    return () => {
      if (window.cancelIdleCallback) window.cancelIdleCallback(later);
      else clearTimeout(later);
      painter.dispose();
      // Bring the still image back until the next first frame.
      setPainted(false);
      refresh.current = undefined;
      poke.current = undefined;
      stop();
      observer.disconnect();
      clearTimeout(zooming);
      listening.abort();
    };
  }, [resolution, size]);

  return (
    <button
      type="button"
      onClick={() => poke.current?.()}
      className={`relative block cursor-pointer touch-manipulation select-none [-webkit-tap-highlight-color:transparent] overflow-hidden rounded-b-[5%] ${className}`}
      style={{ width: size, height: size }}
    >
      <Image
        src={poster}
        alt={alt}
        width={size}
        height={size}
        className={`size-full ${painted ? "opacity-0" : ""}`}
        loading="eager"
        fetchPriority="high"
        draggable={false}
        unoptimized
      />
      <canvas ref={canvas} className="absolute inset-0 size-full" aria-hidden />
    </button>
  );
}
