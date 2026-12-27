"use client";

import {
  animate,
  type MotionValue,
  motion,
  useInView,
  useMotionValue,
  useReducedMotion,
  useTransform,
} from "motion/react";
import {
  type CSSProperties,
  type ReactNode,
  useEffect,
  useRef,
  useState,
} from "react";
import { waitForMarker } from "~/lib/marker-queue";

/** How fast the marker moves, in pixels per second. */
const SPEED = 900;
/** Keeps short highlights from flashing by, in seconds. */
const MIN_DURATION = 0.7;
const RADIUS = "0.25em";

type Line = {
  left: number;
  top: number;
  width: number;
  height: number;
  /** Distance the marker has travelled when it reaches this line. */
  start: number;
};

type TextHighlighterProps = {
  children: ReactNode;
  /** Any CSS color */
  highlightColor?: string;
};

const LineMarker = ({
  line,
  progress,
  color,
}: {
  line: Line;
  progress: MotionValue<number>;
  color: string;
}) => {
  const width = useTransform(
    progress,
    [line.start, line.start + line.width],
    [0, line.width],
  );

  return (
    <motion.span
      aria-hidden="true"
      className="absolute -z-10"
      style={{
        left: line.left,
        top: line.top,
        height: line.height,
        width,
        backgroundColor: color,
        borderRadius: RADIUS,
      }}
    />
  );
};

/**
 * Highlights text like a marker would: one line after the other.
 *
 * CSS can only fill every line of a wrapped text at once, so each line gets its
 * own bar while animating. Once done, a plain background takes over, which
 * keeps following the text when the window is resized.
 */
export const TextHighlighter = ({
  children,
  highlightColor = "hsl(48, 90%, 80%)",
}: TextHighlighterProps) => {
  const textRef = useRef<HTMLSpanElement>(null);
  const originRef = useRef<HTMLSpanElement>(null);
  const isInView = useInView(textRef, { once: true, amount: 0.1 });
  const reduceMotion = useReducedMotion();
  const progress = useMotionValue(0);
  const [lines, setLines] = useState<Line[]>([]);
  const [isDone, setIsDone] = useState(false);

  useEffect(() => {
    const text = textRef.current;
    const originElement = originRef.current;
    if (!isInView || !text || !originElement) return;

    if (reduceMotion) {
      setIsDone(true);
      return;
    }

    let controls: ReturnType<typeof animate> | undefined;

    const giveUpTurn = waitForMarker(text, (done) => {
      const origin = originElement.getBoundingClientRect();
      let distance = 0;

      setLines(
        Array.from(text.getClientRects(), (rect) => {
          const line = {
            left: rect.left - origin.left,
            top: rect.top - origin.top,
            width: rect.width,
            height: rect.height,
            start: distance,
          };
          distance += rect.width;
          return line;
        }),
      );

      progress.set(0);
      controls = animate(progress, distance, {
        duration: Math.max(MIN_DURATION, distance / SPEED),
        ease: "easeInOut",
        onComplete: () => {
          setIsDone(true);
          done();
        },
      });
    });

    return () => {
      controls?.stop();
      giveUpTurn();
    };
  }, [isInView, reduceMotion, progress]);

  const textStyle: CSSProperties = {
    backgroundColor: isDone ? highlightColor : undefined,
    boxDecorationBreak: "clone",
    WebkitBoxDecorationBreak: "clone",
    padding: "0.05em 0.2em",
    // Lets the color spill past the words without pushing the text around.
    margin: "0 -0.2em",
    borderRadius: RADIUS,
  };

  return (
    <span className="relative z-0">
      <span
        ref={originRef}
        aria-hidden="true"
        className="absolute top-0 left-0"
      />
      {!isDone &&
        lines.map((line) => (
          <LineMarker
            key={line.start}
            line={line}
            progress={progress}
            color={highlightColor}
          />
        ))}
      <span
        ref={textRef}
        className="text-[14px] text-neutral-700 leading-[1.8]"
        style={textStyle}
      >
        {children}
      </span>
    </span>
  );
};
