import type { FrameRequest } from "./frames";
import { createFrame } from "./supersample";

let paint: ReturnType<typeof createFrame>;
let current = 0;

self.onmessage = ({ data }: MessageEvent<FrameRequest>) => {
  if (current !== data.resolution) {
    paint = createFrame(data.resolution);
    current = data.resolution;
  }
  self.postMessage(paint(data));
};
