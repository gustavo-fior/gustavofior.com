import { useEffect, useRef } from "react";
import { neutral, type Appearance, type Pose } from "./avatar/model";
import { createRenderer, resolution } from "./avatar/render";

interface AnimatedAvatarProps {
  className?: string;
  size?: number;
  alt?: string;
  /** Override individual animation channels, e.g. pose={{ smile: 1 }}. */
  pose?: Partial<Pose>;
  style?: Appearance;
}

const clamp = (value: number) => Math.max(-1, Math.min(1, value));
function pulse(elapsed: number, duration: number) {
  return elapsed < 0 || elapsed >= duration
    ? 0
    : Math.sin((Math.PI * elapsed) / duration) ** 2;
}

export default function AnimatedAvatar({
  className,
  size = 256,
  alt = "",
  pose,
  style,
}: AnimatedAvatarProps) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const overrides = useRef({ pose, style });
  const refresh = useRef<() => void>();

  useEffect(() => {
    overrides.current = { pose, style };
    refresh.current?.();
  }, [pose, style]);

  useEffect(() => {
    const element = canvas.current;
    const context = element?.getContext("2d");
    if (!element || !context) return;
    const render = createRenderer();
    const frame = context.createImageData(resolution, resolution);
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
    let visible = false,
      animation = 0,
      timer = 0,
      last = 0;
    let blinkAt = 0,
      windAt = 0;
    let attention = 0,
      proximity = 0;
    let x = 0,
      y = 0,
      targetX = 0,
      targetY = 0;
    function stop() {
      cancelAnimationFrame(animation);
      clearTimeout(timer);
      animation = timer = 0;
    }
    function wake() {
      if (!visible || document.hidden || animation) return;
      clearTimeout(timer);
      animation = requestAnimationFrame(draw);
    }
    const draw = (now: number) => {
      animation = 0;
      const dt = Math.min(48, now - last);
      last = now;
      const ease = 1 - Math.exp(-dt / 145);
      attention += (proximity - attention) * ease;
      x += (targetX - x) * ease;
      y += (targetY - y) * ease;
      if (now >= blinkAt + 205) blinkAt = now + 2200 + Math.random() * 2600;
      if (now >= windAt + 1350) windAt = now + 1800 + Math.random() * 3200;
      const tracking =
        Math.abs(x - targetX) +
          Math.abs(y - targetY) +
          Math.abs(proximity - attention) >
        0.002;
      const current = reduced.matches
        ? neutral
        : {
            yaw: x * 0.26,
            pitch: y * 0.13,
            roll: x * 0.04,
            gazeX: x,
            gazeY: y,
            smile: neutral.smile + 0.3 * attention,
            blink: Math.min(1, 1.3 * pulse(now - blinkAt, 205)),
            breeze: pulse(now - windAt, 1350),
          };
      render(
        { ...current, ...overrides.current.pose },
        frame.data,
        overrides.current.style
      );
      context.putImageData(frame, 0, 0);
      if (reduced.matches) return;
      // Sleep between gestures and limit longer movements to roughly 30 fps.
      const delay =
        tracking || now >= blinkAt || now >= windAt
          ? now >= blinkAt
            ? 0
            : 20
          : Math.min(blinkAt, windAt) - now;
      timer = window.setTimeout(wake, delay);
    };
    const follow = (event: PointerEvent) => {
      if (!visible || reduced.matches || event.pointerType === "touch") return;
      const box = element.getBoundingClientRect();
      targetX = clamp((event.clientX - box.left - box.width / 2) / 320);
      targetY = clamp((event.clientY - box.top - box.height / 2) / 340);
      proximity = 1 - Math.min(1, Math.hypot(targetX, targetY) * 2);
      wake();
    };
    const reset = () => {
      proximity = targetX = targetY = 0;
      wake();
    };
    const sync = () => {
      stop();
      attention = x = y = 0;
      blinkAt = performance.now() + 2300;
      windAt = performance.now() + 950;
      reset();
    };
    const observer = new IntersectionObserver(([entry]) => {
      visible = !!entry?.isIntersecting;
      sync();
    });
    refresh.current = wake;
    observer.observe(element);
    window.addEventListener("pointermove", follow);
    document.documentElement.addEventListener("pointerleave", reset);
    document.addEventListener("visibilitychange", sync);
    reduced.addEventListener("change", sync);
    return () => {
      refresh.current = undefined;
      stop();
      observer.disconnect();
      window.removeEventListener("pointermove", follow);
      document.documentElement.removeEventListener("pointerleave", reset);
      document.removeEventListener("visibilitychange", sync);
      reduced.removeEventListener("change", sync);
    };
  }, []);

  return (
    <canvas
      ref={canvas}
      className={className}
      style={{ width: size, height: size }}
      width={resolution}
      height={resolution}
      role={alt ? "img" : undefined}
      aria-label={alt || undefined}
      aria-hidden={!alt || undefined}
    />
  );
}
