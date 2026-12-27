import type { Look, Pose } from "./look";

export interface FrameRequest {
  resolution: number;
  /** Finer resolution for a frame that will stay on screen for a while. */
  detail?: number;
  pose: Pose;
  look: Look;
  body: Pick<Pose, "yaw" | "pitch">;
  breath: number;
  settled: boolean;
}

interface Job {
  request: FrameRequest;
  order: number;
  view?: string;
  key?: string;
}

// Leave the main thread free for scrolling. A few workers take turns on moving
// frames, and one more paints the slow, detailed frame shown at rest. Each
// group keeps just the latest request if painting falls behind.
export function framePainter(
  context: CanvasRenderingContext2D,
  onPaint: () => void,
) {
  let disposed = false;
  let order = 0;
  let shown = 0;
  let latest: FrameRequest | undefined;
  let direct: ((request: FrameRequest) => void) | undefined;
  let failed = false;
  const workers: Worker[] = [];

  // Gestures repeat while the head rests, so their frames are worth keeping.
  // Holds one viewing angle at a time.
  const kept = new Map<string, ImageData>();
  let keptView = "";

  const show = (frame: ImageData) => {
    const { canvas } = context;
    // Resizing clears the canvas, but it is filled again before the next paint.
    if (canvas.width !== frame.width)
      canvas.width = canvas.height = frame.width;
    context.putImageData(frame, 0, 0);
    onPaint();
  };

  async function fallback() {
    if (failed) return;
    failed = true;
    for (const worker of workers) worker.terminate();
    const { createFrame } = await import("./supersample");
    if (disposed || !latest) return;
    let render = createFrame(latest.resolution);
    let current = latest.resolution;
    direct = (request) => {
      if (current !== request.resolution) {
        current = request.resolution;
        render = createFrame(current);
      }
      show(render(request));
    };
    direct(latest);
  }

  const finish = (job: Job, frame: ImageData) => {
    if (disposed) return;
    if (job.key && job.view === keptView) kept.set(job.key, frame);
    // Workers can finish out of turn. Never step back to an older frame.
    if (job.order < shown) return;
    shown = job.order;
    show(frame);
  };

  const group = (limit: number) => {
    const idle: Worker[] = [];
    const busy = new Map<Worker, Job>();
    let pending: Job | undefined;
    const run = (job: Job) => {
      let worker = idle.pop();
      if (!worker && busy.size < limit) {
        try {
          worker = new Worker(new URL("./render.worker.ts", import.meta.url), {
            type: "module",
          });
        } catch {
          void fallback();
          return;
        }
        const created = worker;
        workers.push(created);
        created.onerror = fallback;
        created.onmessage = ({ data }: MessageEvent<ImageData>) => {
          const done = busy.get(created);
          busy.delete(created);
          idle.push(created);
          if (done) finish(done, data);
          const next = pending;
          pending = undefined;
          if (next && next.order > shown) run(next);
        };
      }
      if (!worker) {
        pending = job;
        return;
      }
      busy.set(worker, job);
      worker.postMessage(job.request);
    };
    return run;
  };
  const moving = group(
    Math.max(1, Math.min(3, (navigator.hardwareConcurrency || 2) - 1)),
  );
  const resting = group(1);

  return {
    draw(request: FrameRequest) {
      latest = request;
      if (failed) {
        direct?.(request);
        return;
      }
      if (
        typeof OffscreenCanvas === "undefined" ||
        typeof Worker === "undefined"
      ) {
        void fallback();
        return;
      }
      const { detail = request.resolution } = request;
      const fine = detail > request.resolution;
      const job: Job = {
        request: { ...request, resolution: detail },
        order: ++order,
      };
      const { blink, breeze, ...view } = request.pose;
      if (request.settled && detail <= 384 && !(blink && breeze)) {
        job.view = JSON.stringify([view, request.look, request.body]);
        if (job.view !== keptView) {
          kept.clear();
          keptView = job.view;
        }
        // Finer steps than these are too small to see.
        const pose = {
          ...request.pose,
          blink: Math.round(blink * 4) / 4,
          breeze: Math.round(breeze * 12) / 12,
        };
        job.request.pose = pose;
        job.key = `${detail} ${pose.blink} ${pose.breeze}`;
        const ready = kept.get(job.key);
        if (ready) {
          shown = job.order;
          show(ready);
          return;
        }
      }
      (fine ? resting : moving)(job);
    },
    dispose() {
      disposed = true;
      for (const worker of workers) worker.terminate();
    },
  };
}
