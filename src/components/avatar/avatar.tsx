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
const limit = (value: number) => Math.max(-1, Math.min(1, value));
const pulse = (elapsed: number, duration: number) =>
  elapsed < 0 || elapsed >= duration
    ? 0
    : Math.sin((Math.PI * elapsed) / duration) ** 2;
// A gust rocks the hair back and forth: a small swing, a big one, a small one.
const rock = (elapsed: number) =>
  pulse(elapsed, GUST) * (0.4 - 0.6 * Math.cos((6 * Math.PI * elapsed) / GUST));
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
      if (now >= blinkAt + BLINK) blinkAt = now + around(move.blinkEvery);
      if (now >= gustAt + GUST) gustAt = now + around(move.breezeEvery);
      // A setting that got shorter should not wait for the old, longer pause.
      blinkAt = Math.min(blinkAt, now + move.blinkEvery * 1500);
      gustAt = Math.min(gustAt, now + move.breezeEvery * 1500);

      const { x, y, attention } = current;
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
              sway * 0.03 * Math.sin(now / 1700),
            roll: x * 0.01 * turn + sway * 0.02 * Math.sin(now / 3100),
            gazeX: x * 0.85 * move.follow,
            gazeY: y * 0.85 * move.follow,
            // Relax the smile slightly when looking away.
            smile:
              neutral.smile +
              0.25 * attention -
              Math.min(1, turn) * (0.11 * x * x + 0.04 * y * y),
            blink: Math.min(1, 1.3 * pulse(now - blinkAt, BLINK)),
            breeze: move.breeze * rock(now - gustAt),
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
      const next = Math.min(blinkAt, gustAt) - now;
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
      wake();
    };
    const restart = () => {
      stop();
      measure();
      const now = performance.now();
      last = now;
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
    window.addEventListener("pointermove", follow);
    window.addEventListener("resize", zoomed);
    window.visualViewport?.addEventListener("resize", zoomed);
    document.documentElement.addEventListener("pointerleave", release);
    document.addEventListener("visibilitychange", restart);
    reduced.addEventListener("change", restart);
    return () => {
      if (window.cancelIdleCallback) window.cancelIdleCallback(later);
      else clearTimeout(later);
      painter.dispose();
      // Bring the still image back until the next first frame.
      setPainted(false);
      refresh.current = undefined;
      stop();
      observer.disconnect();
      clearTimeout(zooming);
      window.removeEventListener("pointermove", follow);
      window.removeEventListener("resize", zoomed);
      window.visualViewport?.removeEventListener("resize", zoomed);
      document.documentElement.removeEventListener("pointerleave", release);
      document.removeEventListener("visibilitychange", restart);
      reduced.removeEventListener("change", restart);
    };
  }, [resolution, size]);

  return (
    <span
      className={`relative block select-none overflow-hidden rounded-b-[5%] ${className}`}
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
    </span>
  );
}
