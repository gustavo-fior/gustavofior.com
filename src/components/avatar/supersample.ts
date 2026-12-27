import type { FrameRequest } from "./frames";
import { createRenderer } from "./render";

// The renderer decides each pixel with a single hard sample. Painting larger
// and averaging blocks of pixels down gives soft edges and finer detail.
// Small portraits need it most and can afford it.
// Averaging also blurs, so eyes and hair get their bite back afterwards.
const SHARPEN = 0.8;

export function createFrame(resolution: number) {
  const samples = resolution <= 100 ? 3 : resolution <= 384 ? 2 : 1;
  const wide = resolution * samples;
  const render = createRenderer(wide, resolution <= 180);
  const large = new Uint8ClampedArray(wide * wide * 4);
  const share = 1 / samples ** 2;
  const soft = new Uint8ClampedArray(resolution * resolution * 4);

  // Push each colour away from the average around it. Coverage stays as it is,
  // so the outline keeps its soft edge, and empty paper never counts.
  const sharpen = (small: Uint8ClampedArray) => {
    soft.set(small);
    for (let row = 0; row < resolution; row++)
      for (let column = 0; column < resolution; column++) {
        const at = (row * resolution + column) * 4;
        if (!soft[at + 3]) continue;
        let red = 0,
          green = 0,
          blue = 0,
          total = 0;
        for (let j = -1; j <= 1; j++)
          for (let i = -1; i <= 1; i++) {
            const x = column + i,
              y = row + j;
            if (x < 0 || y < 0 || x >= resolution || y >= resolution) continue;
            const from = (y * resolution + x) * 4;
            const weight = (i ? 1 : 2) * (j ? 1 : 2) * (soft[from + 3] ?? 0);
            red += (soft[from] ?? 0) * weight;
            green += (soft[from + 1] ?? 0) * weight;
            blue += (soft[from + 2] ?? 0) * weight;
            total += weight;
          }
        const push = (value = 0, around = 0) =>
          value + SHARPEN * (value - around / total);
        small[at] = push(soft[at], red);
        small[at + 1] = push(soft[at + 1], green);
        small[at + 2] = push(soft[at + 2], blue);
      }
  };

  return ({ pose, look, body, breath }: FrameRequest) => {
    render(pose, large, look, body, breath);
    const frame = new ImageData(resolution, resolution);
    const small = frame.data;
    for (let row = 0; row < resolution; row++)
      for (let column = 0; column < resolution; column++) {
        let red = 0,
          green = 0,
          blue = 0,
          alpha = 0;
        for (let j = 0; j < samples; j++) {
          let from = ((row * samples + j) * wide + column * samples) * 4;
          for (let i = 0; i < samples; i++, from += 4) {
            const a = large[from + 3] ?? 0;
            red += (large[from] ?? 0) * a;
            green += (large[from + 1] ?? 0) * a;
            blue += (large[from + 2] ?? 0) * a;
            alpha += a;
          }
        }
        if (!alpha) continue;
        // Weigh colours by coverage, so empty paper never darkens an edge.
        const at = (row * resolution + column) * 4;
        small[at] = red / alpha;
        small[at + 1] = green / alpha;
        small[at + 2] = blue / alpha;
        small[at + 3] = alpha * share;
      }
    if (samples > 1) sharpen(small);
    return frame;
  };
}
