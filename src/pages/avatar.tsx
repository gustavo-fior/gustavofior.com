import Head from "next/head";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import {
  ArrowLeft,
  Check,
  Copy,
  Download,
  Minus,
  Plus,
  Pause,
  Play,
  RotateCcw,
  Columns2,
  Move,
} from "lucide-react";
import {
  appearance,
  neutral,
  type Pose,
  type Appearance,
} from "~/components/avatar/model";
import { createRenderer } from "~/components/avatar/render";
import css from "~/styles/avatar.module.css";

type Settings = Pose & Appearance;
type Control = [keyof Settings, string, number, number, number?];
const panels: Record<string, Record<string, Control[]>> = {
  Pose: {
    "Head rotation": [
      ["yaw", "Turn", -20, 20, 1],
      ["pitch", "Nod", -12, 12, 1],
      ["roll", "Tilt", -12, 12, 1],
    ],
    Eyes: [
      ["gazeX", "Look sideways", -1, 1],
      ["gazeY", "Look up / down", -1, 1],
      ["blink", "Blink", 0, 1],
    ],
    "Expression & motion": [
      ["smile", "Smile", 0, 1],
      ["breeze", "Breeze", 0, 1],
    ],
  },
  Face: {
    Proportions: [
      ["width", "Face width", 0.9, 1.12],
      ["jaw", "Jaw width", 0.9, 1.1],
      ["chin", "Chin length", 0.85, 1.15],
      ["ears", "Ear size", 0.7, 1.2],
      ["neck", "Neck width", 0.84, 1.04],
      ["nose", "Nose depth", 0.6, 1.3],
    ],
    "Eyes & brows": [
      ["spacing", "Eye spacing", 25, 33, 0.5],
      ["eyeSize", "Eye width", 0.8, 1.15],
      ["openness", "Eye openness", 0.55, 1.3],
      ["browHeight", "Brow height", -5, 5, 0.5],
      ["browWeight", "Brow thickness", 0.6, 1.45],
    ],
    Smile: [
      ["mouthWidth", "Mouth width", 0.8, 1.16],
      ["dimples", "Dimples", 0, 1.5],
    ],
  },
  Style: {
    Hair: [
      ["volume", "Volume", 0.96, 1.14],
      ["fringe", "Fringe length", -8, 9, 0.5],
      ["sweep", "Side sweep", -10, 10, 0.5],
      ["copper", "Hair brightness", -0.28, 0.22],
    ],
    Palette: [
      ["skin", "Skin tone", -0.23, 0.15],
      ["shirt", "Shirt brightness", -0.35, 0.45],
    ],
    "Lighting & surface": [
      ["light", "Light direction", -0.5, 0.5],
      ["brightness", "Exposure", -0.16, 0.16],
      ["texture", "Grain", 0, 2],
    ],
  },
};
const defaults = { ...neutral, ...appearance };
const storageKey = "avatar-studio-v1";
const degrees = Math.PI / 180;
const limit = (x: number, min: number, max: number) =>
  Math.min(max, Math.max(min, x));
function splitSettings(settings: Settings) {
  const pose = { ...neutral };
  for (const key of Object.keys(pose) as (keyof Pose)[])
    pose[key] = settings[key];
  pose.yaw *= degrees;
  pose.roll *= degrees;
  pose.pitch *= degrees;
  const style = { ...appearance };
  for (const key of Object.keys(style) as (keyof Appearance)[])
    style[key] = settings[key];
  return { pose, style };
}

export default function AvatarPlayground() {
  const [settings, setSettings] = useState<Settings>(defaults);
  const [tab, setTab] = useState("Pose");
  const [zoom, setZoom] = useState(100);
  const [compare, setCompare] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [message, setMessage] = useState("");
  const [ready, setReady] = useState(false);
  const canvas = useRef<HTMLCanvasElement>(null);
  const drag = useRef<{ x: number; y: number; yaw: number; pitch: number }>();
  const options = useRef(settings);
  const redraw = useRef<() => void>();
  useEffect(() => {
    try {
      const saved = JSON.parse(
        localStorage.getItem(storageKey) ?? "{}"
      ) as Partial<Settings>;
      const next = { ...defaults };
      for (const panel of Object.values(panels))
        for (const [key, , min, max] of Object.values(panel).flat()) {
          const value = saved[key];
          if (typeof value === "number" && Number.isFinite(value))
            next[key] = limit(value, min, max);
        }
      setSettings(next);
    } catch {
      /* Storage may be unavailable. */
    }
    setReady(true);
  }, []);
  useEffect(() => {
    options.current = settings;
    redraw.current?.();
    if (!ready) return;
    try {
      localStorage.setItem(storageKey, JSON.stringify(settings));
    } catch {
      /* Keep editing in memory. */
    }
  }, [settings, ready]);
  useEffect(() => {
    const ctx = canvas.current?.getContext("2d");
    if (!ctx) return;
    const size = ctx.canvas.width;
    const render = createRenderer(size);
    const frame = ctx.createImageData(size, size);
    let id = 0,
      timer = 0;
    const start = performance.now();
    const draw = (now: number) => {
      id = 0;
      const { pose, style } = splitSettings(options.current);
      if (playing) {
        const t = (now - start) / 1000;
        const turn = Math.sin(t * 1.45);
        pose.yaw = limit(pose.yaw + 0.17 * turn, -0.35, 0.35);
        pose.pitch = limit(pose.pitch + 0.06 * Math.sin(t * 2), -0.21, 0.21);
        pose.gazeX = limit(pose.gazeX + turn * 0.7, -1, 1);
        pose.blink = Math.max(
          pose.blink,
          Math.exp(-((((t % 3.6) - 1.9) / 0.085) ** 2))
        );
        pose.breeze = Math.max(
          pose.breeze,
          Math.max(0, Math.sin(t * 2.2)) ** 2
        );
      }
      render(pose, frame.data, style);
      ctx.putImageData(frame, 0, 0);
      if (playing) timer = window.setTimeout(schedule, 15);
    };
    function schedule() {
      clearTimeout(timer);
      if (!id) id = requestAnimationFrame(draw);
    }
    redraw.current = schedule;
    schedule();
    return () => {
      redraw.current = undefined;
      cancelAnimationFrame(id);
      clearTimeout(timer);
    };
  }, [playing]);
  useEffect(() => {
    if (!message) return;
    const timer = setTimeout(() => setMessage(""), 2000);
    return () => clearTimeout(timer);
  }, [message]);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(
        JSON.stringify(splitSettings(settings), null, 2)
      );
      setMessage("Copied");
    } catch {
      setMessage("Clipboard unavailable");
    }
  };
  const download = () => {
    if (!canvas.current) return;
    const link = document.createElement("a");
    link.href = canvas.current.toDataURL();
    link.download = "gustavo-avatar.png";
    link.click();
  };
  return (
    <div className={css.app}>
      <Head>
        <title>Avatar playground · Gustavo Fior</title>
        <meta name="robots" content="noindex" />
      </Head>
      <header className={css.header}>
        <Link aria-label="Back to portfolio" href="/">
          <ArrowLeft size={17} />
        </Link>
        <h1>Avatar playground</h1>
        <button
          onClick={() => {
            setSettings(defaults);
            setZoom(100);
            setPlaying(false);
          }}
        >
          <RotateCcw /> Reset
        </button>
        <button className={css.primary} onClick={download}>
          <Download /> <span>Export PNG</span>
          <b>PNG</b>
        </button>
      </header>
      <div className={css.stage}>
        <div className={css.tools}>
          <button aria-pressed={playing} onClick={() => setPlaying(!playing)}>
            {playing ? <Pause /> : <Play />}
            {playing ? "Pause" : "Animate"}
          </button>
          <button aria-pressed={compare} onClick={() => setCompare(!compare)}>
            <Columns2 />
            Compare
          </button>
        </div>
        <div
          className={css.viewport}
          data-compare={compare}
          onPointerDown={(event) => {
            event.currentTarget.setPointerCapture(event.pointerId);
            drag.current = {
              x: event.clientX,
              y: event.clientY,
              yaw: settings.yaw,
              pitch: settings.pitch,
            };
            setPlaying(false);
          }}
          onPointerMove={(event) => {
            const start = drag.current;
            if (!start) return;
            const yaw = limit(
              Math.round(start.yaw + (event.clientX - start.x) / 5),
              -20,
              20
            );
            const pitch = limit(
              Math.round(start.pitch + (event.clientY - start.y) / 5),
              -12,
              12
            );
            setSettings((prev) => ({ ...prev, yaw, pitch }));
          }}
          onLostPointerCapture={() => {
            drag.current = undefined;
          }}
        >
          <figure>
            <canvas
              width={720}
              height={720}
              aria-label="Editable avatar"
              ref={canvas}
              style={{ transform: `scale(${zoom / 100})` }}
            />
            {compare && <figcaption>3D model</figcaption>}
          </figure>
          {compare && (
            <figure>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/idle.png"
                draggable={false}
                alt="Original avatar"
                style={{ transform: `scale(${zoom / 100})` }}
              />
              <figcaption>Original</figcaption>
            </figure>
          )}
        </div>
        <div className={css.bottom}>
          <span>
            <Move size={14} /> Drag to rotate
          </span>
          <div>
            <button
              aria-label="Zoom out"
              disabled={zoom <= 50}
              onClick={() => setZoom(zoom - 25)}
            >
              <Minus />
            </button>
            <button title="Reset zoom" onClick={() => setZoom(100)}>
              {zoom}%
            </button>
            <button
              aria-label="Zoom in"
              disabled={zoom >= 200}
              onClick={() => setZoom(zoom + 25)}
            >
              <Plus />
            </button>
          </div>
        </div>
      </div>
      <aside className={css.inspector}>
        <nav>
          {Object.keys(panels).map((name) => (
            <button
              key={name}
              aria-pressed={tab === name}
              onClick={() => setTab(name)}
            >
              {name}
            </button>
          ))}
        </nav>
        <div className={css.scroll} key={tab}>
          {Object.entries(panels[tab] ?? {}).map(([group, controls]) => (
            <section key={group}>
              <h2>{group}</h2>
              {controls.map(([key, label, min, max, step = 0.01]) => {
                const value = settings[key];
                const angle =
                  key === "yaw" || key === "pitch" || key === "roll";
                const unit = angle ? "°" : step < 0.5 ? "%" : "";
                const display = step < 0.5 ? Math.round(value * 100) : value;
                return (
                  <div key={key} className={css.control}>
                    <span>{label}</span>
                    <input
                      aria-label={label}
                      aria-valuetext={String(display) + unit}
                      type="range"
                      min={min}
                      max={max}
                      step={step}
                      value={value}
                      style={{
                        backgroundSize: `${
                          (100 * (value - min)) / (max - min)
                        }% 100%`,
                      }}
                      onChange={(e) => {
                        const n = e.target.valueAsNumber;
                        setSettings((prev) => ({ ...prev, [key]: n }));
                      }}
                    />
                    <button
                      type="button"
                      aria-label={`Reset ${label}`}
                      title={`Reset ${label}`}
                      onClick={() =>
                        setSettings((prev) => ({
                          ...prev,
                          [key]: defaults[key],
                        }))
                      }
                    >
                      {display}
                      {unit}
                    </button>
                  </div>
                );
              })}
            </section>
          ))}
        </div>
        <footer>
          <button onClick={() => void copy()}>
            {message ? <Check /> : <Copy />}
            {message || "Copy settings"}
          </button>
        </footer>
      </aside>
    </div>
  );
}
