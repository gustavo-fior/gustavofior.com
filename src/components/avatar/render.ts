import { headShapes, type Look, type Pose, SUNBURN } from "./look";
import {
  buildModel,
  faceOffset,
  type Mesh,
  type Point,
  relief,
  spot,
  type Vertex,
} from "./model";
import { mix, portrait } from "./portrait";

// A small orthographic software renderer keeps the pixel grid stable and avoids
// a WebGL dependency for a single portrait. The bust fills a square VIEW units
// wide. Surfaces are collected first and lit afterwards, one pixel at a time.
const HEAD_SCALE = 0.955;
const VIEW = 304;
const MIDDLE = 33.5;
const PARTS = ["face", "ear", "neck", "shirt", "hair", "lock"] as const;

const clamp = (n: number) => Math.max(0, Math.min(1, n));
const ease = (from: number, to: number, n: number) => {
  const t = clamp((n - from) / (to - from));
  return t * t * (3 - 2 * t);
};
// Math.hypot guards against overflow, which makes it slow in a loop like this.
const far = (x: number, y: number, z = 0) => Math.sqrt(x * x + y * y + z * z);
function unit([x, y, z]: Point): Point {
  const length = far(x, y, z) || 1;
  return [x / length, y / length, z / length];
}
function rgb(hex: string): Point {
  const n = Number.parseInt(hex.slice(1, 7), 16);
  return [n >> 16, (n >> 8) & 255, n & 255];
}
function noise(x: number, y: number) {
  const h =
    Math.imul(Math.floor(x), 73856093) ^ Math.imul(Math.floor(y), 19349663);
  return (Math.imul(h ^ (h >>> 13), 1274126177) >>> 0) / 4294967296 - 0.5;
}

// The same noise with soft transitions, for shapes longer than one step.
function drift(x: number, y: number) {
  const s = ease(0, 1, x - Math.floor(x)),
    t = ease(0, 1, y - Math.floor(y));
  const above = noise(x, y) * (1 - s) + noise(x + 1, y) * s;
  const below = noise(x, y + 1) * (1 - s) + noise(x + 1, y + 1) * s;
  return above * (1 - t) + below * t;
}

// 256 steps over light levels 0 to 1.28.
function ramp(stops: [number, number, number, number][]) {
  const table = new Float32Array(256 * 3);
  for (let i = 0; i < 256; i++) {
    const level = i / 200;
    const next = Math.max(
      1,
      stops.findIndex(([at]) => at >= level),
    );
    const end = level > (stops.at(-1)?.[0] ?? 0) ? stops.length - 1 : next;
    const a = stops[end - 1],
      b = stops[end];
    if (!a || !b) continue;
    const t = clamp((level - a[0]) / (b[0] - a[0]));
    for (let n = 0; n < 3; n++)
      table[i * 3 + n] =
        (a[n + 1] ?? 0) + ((b[n + 1] ?? 0) - (a[n + 1] ?? 0)) * t;
  }
  return table;
}

// Heights where a head shape sets its widths: forehead, cheeks, jaw, chin.
const LEVELS = [-55, 5, 56, 82] as const;
// How much wider the head is at each height, one step per unit from -128.
function outline(style: Look) {
  const shape = headShapes[style.headShape];
  return Float32Array.from({ length: 256 }, (_, i) => {
    const y = i - 128;
    let n = 0;
    while (n < 2 && y > (LEVELS[n + 1] ?? 0)) n++;
    const from = shape[n] ?? 1,
      to = shape[n + 1] ?? 1;
    const width =
      from + (to - from) * ease(LEVELS[n] ?? 0, LEVELS[n + 1] ?? 0, y);
    const corner = 0.04 * (style.jawCorner - 0.5) * spot(0, (y - 59) / 7);
    // Straight runs into the chin leave a small round end, not a wide bowl.
    // The very tip is blunt.
    const chin =
      0.14 * (0.5 - style.chinRound) * spot(0, (y - 78) / 6) +
      0.24 * (1 - style.chinRound) * ease(77, 88, y);
    const taper =
      style.taper * (0.055 * ease(48, -6, y) - 0.05 * ease(34, 66, y));
    return (
      width *
      (1 + taper) *
      (1 + (style.chinWidth - 1) * ease(56, 80, y)) *
      (1 + corner + chin)
    );
  });
}

// Light on skin as a few flat tones, like planes cut with a palette knife.
const PLANES = [0.3, 0.46, 0.6, 0.75, 0.88, 1] as const;
function plane(level: number) {
  let tone: number = PLANES[0];
  for (let n = 1; n < PLANES.length; n++) {
    const from = PLANES[n - 1] ?? 0,
      to = PLANES[n] ?? 0;
    const edge = (from + to) / 2;
    tone += (to - from) * ease(edge - 0.016, edge + 0.016, level);
  }
  return tone;
}

// Skin from deep shade to highlight, around the colour picked for the shade.
// Shares are relative to plain lit skin.
function skinRamp(shadeColor: string) {
  const shade = rgb(shadeColor);
  const r = shade[0] / 250,
    g = shade[1] / 202,
    b = shade[2] / 161;
  return ramp([
    [0, r * 0.62, g * 0.5, b * 0.4],
    [0.3, r * 0.87, g * 0.83, b * 0.78],
    [0.46, r, g, b],
    [0.6, r + (0.98 - r) * 0.4, g + (0.93 - g) * 0.35, b + (0.9 - b) * 0.32],
    [0.75, 0.98, 0.94, 0.91],
    [0.88, 1, 1.05, 1.04],
    [1, 1.01, 1.14, 1.18],
  ]);
}

// The lit tendon descends from behind the ear toward the collar.
// Its edge breaks into short brush strokes where it crosses the throat.
function throatLight(x: number, y: number) {
  const grain = drift(x / 4, y / 11);
  const throat = x - 10 + (y - 118) * 0.22 + 3 * grain;
  const tendon = x + 28 - (y - 108) * 0.36;
  const lower = ease(105, 151, y);
  return (
    0.13 * ease(-15, -45, x) * (1 - lower) -
    0.08 * spot((x + 43) / 7, (y - 126) / 19) +
    0.13 * spot(tendon / 7, (y - 116) / 26) -
    0.265 * spot(throat / 16, (y - 126) / 49) -
    0.15 * lower * ease(-20, -41, x) +
    0.12 * spot((x - 38) / 15, (y - 92) / 29) +
    0.125 * spot((x - 19 + 0.33 * (y - 140)) / 8, (y - 153) / 17) -
    0.07 * ease(-32, 12, x) +
    0.068 * grain +
    0.045 * noise(x / 2.6, y / 5)
  );
}

// A stroke is flatter through its centre and feathers into the next one.
function strokeCoordinate(t: number) {
  const base = Math.floor(t);
  return base + ease(0.21, 0.79, t - base);
}

// Shares of the picked hair colour.
const HAIR_DARK: Point = [0.58, 0.44, 0.22];
const HAIR_LIGHT: Point = [1.31, 1.56, 1.98];

// Creases in the shirt: from, to, width, and how much light they gain or lose.
const FOLDS = [
  [-116, 154, -78, 135, 4, -0.5],
  [-110, 150, -84, 134, 6, 0.2],
  [-98, 152, -58, 172, 4.5, -0.55],
  [-74, 165, -20, 183, 2.6, -0.7],
  [-92, 168, -44, 190, 8, 0.2],
  [2, 180, 50, 170, 2.6, -0.7],
  [34, 180, 88, 140, 6, 0.4],
  [58, 178, 82, 150, 3.5, -0.5],
  [90, 172, 118, 148, 6, 0.3],
] as const;

// Water barely tints the hair. It flattens the tufts and draws the strands
// out long and unbroken; `place` then hangs them over the forehead in points.
function soak(look: Look, wet: number): Look {
  if (!wet) return look;
  return {
    ...look,
    hairColor: mix(look.hairColor, "#7d4316", 0.5 * wet),
    volume: look.volume - 0.05 * wet,
    fringe: look.fringe + 17 * wet,
    sweep: look.sweep + 6 * wet,
    spikes: look.spikes - 0.62 * wet,
    strands: look.strands + 0.45 * wet,
    chop: look.chop - 0.34 * wet,
    gloss: look.gloss + 0.7 * wet,
  };
}

// Strand width and wave place the pattern itself. Easing them would slide every
// strand across the head, so the wet pattern fades in over the dry one instead.
const soaked = (look: Look) => ({
  width: look.strandWidth + 0.5,
  wave: look.strandWave - 0.5,
});

// Reading glasses, in the same units as the face. Both halves mirror.
const LENS = { x: 28.5, y: -6, wide: 19, tall: 16.5, round: 14 };
const RIM = 1.8;
const HINGE = 57;
// Distance to the middle of the rim, negative inside the lens.
function lens(x: number, y: number) {
  const across = Math.abs(Math.abs(x) - LENS.x) - LENS.wide + LENS.round,
    down = Math.abs(y - LENS.y) - LENS.tall + LENS.round;
  return (
    far(Math.max(0, across), Math.max(0, down)) +
    Math.min(0, Math.max(across, down)) -
    LENS.round
  );
}
// Distance to the frame: both rims, the bridge and the hinges.
function frame(x: number, y: number) {
  const side = Math.abs(x);
  let near = Math.abs(lens(x, y));
  if (side < LENS.x - LENS.wide + 1)
    near = Math.min(near, Math.abs(y - LENS.y + 5.5 - 0.03 * x * x));
  if (side > LENS.x + LENS.wide - 1)
    near = Math.min(near, far(Math.max(0, side - HINGE), y - LENS.y + 6));
  return near - RIM;
}

// Slope and openness of the sculpted features, in face coordinates. The face
// is symmetric, so only one half is stored.
const DETAIL = 2;
const WIDE = 64 * DETAIL;
const TALL = 184 * DETAIL;
// Two rings of neighbours, to tell creases from open skin.
const AROUND = [5, 12].flatMap((r) =>
  Array.from({ length: 8 }, (_, n) => [
    Math.round(Math.cos((n * Math.PI) / 4) * r),
    Math.round(Math.sin((n * Math.PI) / 4) * r),
  ]),
);
type Features = Parameters<typeof relief>[2];
function sculptor() {
  const height = new Float32Array(WIDE * TALL);
  const map = new Float32Array(WIDE * TALL * 3);
  let last: Features | undefined;
  const at = (i: number, j: number) =>
    height[
      Math.max(0, Math.min(TALL - 1, j)) * WIDE +
        Math.min(WIDE - 1, Math.abs(i))
    ] ?? 0;
  return (features: Features) => {
    // A smile only moves the lower face, so the rest is kept.
    const partial =
      last &&
      last.nose === features.nose &&
      last.spacing === features.spacing &&
      last.mouthWidth === features.mouthWidth &&
      last.definition === features.definition;
    const top = partial ? (92 + 4) * DETAIL : 0;
    const bottom = partial ? (92 + 62) * DETAIL : TALL;
    const right = partial ? 50 * DETAIL : WIDE;
    last = features;
    for (let j = top; j < bottom; j++)
      for (let i = 0; i < right; i++)
        height[j * WIDE + i] = relief(i / DETAIL, j / DETAIL - 92, features);
    for (let j = Math.max(0, top - 12); j < Math.min(TALL, bottom + 12); j++)
      for (let i = 0; i < Math.min(WIDE, right + 12); i++) {
        const k = (j * WIDE + i) * 3;
        map[k] = ((at(i + 1, j) - at(i - 1, j)) * DETAIL) / 2;
        map[k + 1] = ((at(i, j + 1) - at(i, j - 1)) * DETAIL) / 2;
        let around = 0;
        for (const [x, y] of AROUND) around += at(i + (x ?? 0), j + (y ?? 0));
        map[k + 2] = clamp(1 - 0.2 * Math.max(0, around / 16 - at(i, j)));
      }
    return map;
  };
}

export function createRenderer(
  resolution: number,
  // Small portraits get a lighter mesh and coarser paint.
  thumbnail = resolution <= 180,
) {
  const scale = resolution / VIEW;
  const size = resolution ** 2;
  const drawPortrait = portrait(thumbnail ? 1 : 3);
  let meshes: Mesh[] | undefined;
  const sculpt = sculptor();
  let detail = new Float32Array(0);
  let sculpted = "";
  // What each dab of paint covers, sampled at its middle.
  const depth = new Float32Array(size);
  const covers = new Uint8Array(size);
  // Per dab: colour coordinates, normal, openness.
  const surface = new Float32Array(size * 6);
  // Per pixel.
  const part = new Uint8Array(size);
  const colors = new Uint32Array(size);
  // Cache in cloth coordinates so folds travel with the shoulders.
  const folds = new Float32Array(320 * 128);
  let folded = -1;
  // What the key light sees, for cast shadows.
  const SHADE = 212;
  const lit = new Float32Array(SHADE ** 2);

  function rasterize(
    { triangles, part: name }: Mesh,
    cell: number,
    columns: number,
  ) {
    const zoom = scale / cell,
      origin = (resolution / 2 - (cell >> 1)) / cell;
    const id = PARTS.indexOf(name) + 1;
    for (const [a, b, c] of triangles) {
      const x = origin + a.view[0] * zoom,
        y = origin + (a.view[1] - MIDDLE) * zoom;
      const bx = (b.view[0] - a.view[0]) * zoom,
        by = (b.view[1] - a.view[1]) * zoom,
        cx = (c.view[0] - a.view[0]) * zoom,
        cy = (c.view[1] - a.view[1]) * zoom;
      const area = bx * cy - by * cx;
      // Tufts are single sheets, so both of their sides count.
      if (area === 0 || (area < 0 && name !== "lock")) continue;
      const left = Math.max(0, Math.ceil(x + Math.min(0, bx, cx))),
        right = Math.min(columns - 1, x + Math.max(0, bx, cx));
      const top = Math.max(0, Math.ceil(y + Math.min(0, by, cy))),
        bottom = Math.min(columns - 1, y + Math.max(0, by, cy));
      for (let j = top; j <= bottom; j++)
        for (let k = left; k <= right; k++) {
          const u = ((k - x) * cy - (j - y) * cx) / area,
            v = ((j - y) * bx - (k - x) * by) / area,
            w = 1 - u - v;
          if (u < -0.00001 || v < -0.00001 || w < -0.00001) continue;
          const index = j * columns + k;
          const d = w * a.view[2] + u * b.view[2] + v * c.view[2];
          if (d <= (depth[index] ?? Infinity)) continue;
          depth[index] = d;
          covers[index] = id;
          const s = index * 6;
          surface[s] = w * a.paint[0] + u * b.paint[0] + v * c.paint[0];
          surface[s + 1] = w * a.paint[1] + u * b.paint[1] + v * c.paint[1];
          surface[s + 2] = w * a.turned[0] + u * b.turned[0] + v * c.turned[0];
          surface[s + 3] = w * a.turned[1] + u * b.turned[1] + v * c.turned[1];
          surface[s + 4] = w * a.turned[2] + u * b.turned[2] + v * c.turned[2];
          surface[s + 5] = w * a.open + u * b.open + v * c.open;
        }
    }
  }

  // How far the paint moves from one dab to the next: left, right, up, down.
  // A dab that faces something else borrows the step from its other side.
  const slopes = new Float32Array(8);
  function measure(dab: number, columns: number, id: number) {
    const s = dab * 6;
    for (let k = 0; k < 4; k++) {
      const step = (k % 2 ? 1 : -1) * (k < 2 ? 1 : columns);
      slopes[k * 2] = slopes[k * 2 + 1] = Number.NaN;
      if (covers[dab + step] !== id) continue;
      const n = (dab + step) * 6,
        sign = Math.sign(step);
      const across = ((surface[n] ?? 0) - (surface[s] ?? 0)) * sign,
        height = ((surface[n + 1] ?? 0) - (surface[s + 1] ?? 0)) * sign;
      // A bigger jump is a different part of the face, behind this one.
      if (Math.abs(across) + Math.abs(height) > 6) continue;
      slopes[k * 2] = across;
      slopes[k * 2 + 1] = height;
    }
    for (let i = 0; i < 8; i++)
      if (Number.isNaN(slopes[i])) slopes[i] = slopes[i ^ 2] || 0;
  }

  // Shadows change hue instead of just getting darker. Three channels per step
  // of light.
  let skin = new Float32Array(0);
  let skinShade = "";
  const ramps = {
    cloth: ramp([
      [0, 0.12, 0.11, 0.11],
      [0.3, 0.55, 0.54, 0.54],
      [0.55, 1.2, 1.2, 1.2],
      [0.8, 1.75, 1.75, 1.73],
      [1.1, 2.2, 2.2, 2.12],
    ]),
  };

  return (
    p: Pose,
    pixels: Uint8ClampedArray,
    look: Look,
    body: Pick<Pose, "yaw" | "pitch"> = p,
    breath = 0,
  ) => {
    const style = soak(look, p.wet);
    const dryStrands = { width: look.strandWidth, wave: look.strandWave };
    const wetStrands = soaked(look);
    const breeze = p.breeze * (1 - 0.55 * p.wet);
    const model = meshes ?? buildModel(thumbnail);
    meshes = model;
    // The eyes cover the remaining angle once the head has turned.
    const gaze = (value: number, angle: number) =>
      value * angle > 0 ? value * (1 - 0.29 * clamp(Math.abs(angle))) : value;
    const sample = drawPortrait(
      {
        ...p,
        gazeX: gaze(p.gazeX, p.yaw / 0.32),
        gazeY: gaze(p.gazeY, p.pitch / 0.16),
      },
      style,
    );
    if (style.shadeColor !== skinShade) {
      skin = skinRamp(style.shadeColor);
      skinShade = style.shadeColor;
    }
    // The sculpt only follows the smile in steps, it is too costly per frame.
    const features = {
      nose: style.nose,
      spacing: style.spacing,
      mouthWidth: style.mouthWidth,
      definition: style.definition,
      smile: Math.round(p.smile * style.curve * 4) / 4,
    };
    const key = Object.values(features).join();
    if (key !== sculpted) {
      detail = sculpt(features);
      sculpted = key;
      for (const mesh of model)
        if (mesh.part === "face")
          for (const vertex of mesh.vertices) {
            vertex.raised = faceOffset(vertex.point, features);
          }
    }
    const widths = outline(style);
    const widthAt = (y: number) =>
      widths[Math.max(0, Math.min(255, Math.round(y) + 128))] ?? 1;
    const stretch = headShapes[style.headShape][4] - 1;
    // Nobody is symmetric. Rows of the face tilt a little, each by its own
    // amount: both the paint and the sculpt are looked up along the slant.
    const turnAmount = ease(0, 0.35, Math.abs(p.yaw));
    const slant = Float32Array.from({ length: 256 }, (_, i) => {
      const y = i - 128;
      return (
        (style.mouthUneven *
          (4.5 - 1.1 * turnAmount) *
          spot(0, (y - 42) / 15)) /
          31 +
        (style.eyeUneven * 3 * spot(0, (y + 12) / 13)) / 28
      );
    });
    const straight = (u: number, v: number) =>
      v - u * (slant[Math.max(0, Math.min(255, Math.round(v) + 128))] ?? 0);
    const skinTint = rgb(style.skinColor).map(
      (v, i) => v / ([245, 195, 160][i] ?? 1),
    ) as Point;
    // The face and ears burn in their own texture.
    const neckTint = skinTint.map(
      (v, i) => v * (1 + ((SUNBURN[i] ?? 1) - 1) * p.wet),
    ) as Point;
    const hairColor = rgb(style.hairColor);
    const cloth = rgb(style.outfitColor);
    // Light is painted in square dabs. Facial features stay finer than that.
    const cell = Math.max(1, Math.round(style.pixels * scale));
    const middle = cell >> 1;
    const columns = Math.ceil(resolution / cell);

    // Cancel the incidental tilt from nodding after a turn.
    const roll =
      p.roll +
      0.78 * Math.atan2(Math.sin(p.pitch) * Math.sin(p.yaw), Math.cos(p.yaw));
    const sy = Math.sin(p.yaw),
      cy = Math.cos(p.yaw),
      sx = Math.sin(p.pitch),
      cx = Math.cos(p.pitch),
      sr = Math.sin(roll),
      cr = Math.cos(roll);
    const rotate = (x: number, y: number, z: number, out: Point) => {
      const turn = cy * x + sy * z,
        back = cy * z - sy * x;
      const nod = cx * y + sx * back;
      out[0] = cr * turn - sr * nod;
      out[1] = sr * turn + cr * nod;
      out[2] = cx * back - sx * y;
    };
    // The key light is in front and to one side. Y runs down.
    const sun = unit([style.light * 1.6, -0.42, 1]);
    const farSide = -Math.sign(style.light || -1);
    // Where the light would be if the head had not turned. The paint already
    // holds that light, so only the difference is added.
    const rest: Point = [0, 0, 0];
    rotate(sun[0], sun[1], sun[2], rest);
    const across = unit([sun[2], 0, -sun[0]]);
    const down: Point = [
      sun[1] * across[2],
      sun[2] * across[0] - sun[0] * across[2],
      -sun[1] * across[0],
    ];
    const unitsToShade = SHADE / 400;
    const shadeX = (x: number, y: number, z: number) =>
      SHADE / 2 +
      (across[0] * x + across[1] * (y - MIDDLE) + across[2] * z) * unitsToShade;
    const shadeY = (x: number, y: number, z: number) =>
      SHADE / 2 +
      (down[0] * x + down[1] * (y - MIDDLE) + down[2] * z) * unitsToShade;
    const toward = (x: number, y: number, z: number) =>
      sun[0] * x + sun[1] * (y - MIDDLE) + sun[2] * z;

    const shoulder = body.yaw * 0.38;
    const lean = body.yaw * 0.125;
    const neckTurn = p.yaw * 0.74;
    const cs = Math.cos(shoulder),
      ss = Math.sin(shoulder);
    const cn = Math.cos(neckTurn),
      sn = Math.sin(neckTurn);
    const shift = 15 * sy;
    const perspectiveAt = (depth: number) =>
      1 + (turnAmount * (depth - 28)) / 1680;
    const reliefMix =
      style.relief * (1 + 1.5 * turnAmount * (1 - style.relief));
    const place = (name: Mesh["part"], spike: boolean, vertex: Vertex) => {
      const torso = name === "neck" || name === "shirt";
      const { point, normal, view, turned, shade, wind, root, core } = vertex;
      let [x, y, z]: Point = point;
      if (core) {
        x = core[0] + (x - core[0]) * style.clumpSize;
        y = core[1] + (y - core[1]) * style.clumpSize;
        z = core[2] + (z - core[2]) * style.clumpSize;
      }
      if (root) {
        const long = style.tufts * (spike ? style.spikes : 1);
        x = root[0] + (x - root[0]) * long;
        y = root[1] + (y - root[1]) * long;
        z = root[2] + (z - root[2]) * long;
      }
      if (name === "face") {
        z += vertex.raised;
        // Foreshorten the jaw corner as it passes behind the cheek.
        x *=
          1 -
          0.039 *
            turnAmount *
            ease(24, 53, Math.abs(x)) *
            spot(0, (y - 56) / 14);
        x *= 1 + (style.jaw - 1) * clamp((y - 10) / 46);
        x *= widthAt(y);
        y += Math.max(0, y - 45) * (style.chin - 1);
        y += Math.max(0, y) * stretch;
      } else if (name === "shirt") {
        x *= 1 + 0.014 * ease(72, 138, Math.abs(x));
        x *= 1 + wind * (style.collarWidth - 1);
        y += wind * style.collarDrop;
      } else if (name === "hair" || name === "lock") {
        x += style.part * spot((x - 28) / 34, 0) * ease(-45, -65, y);
        // Open the hairline around the temples without moving the crown.
        const temple = Math.abs(x);
        x +=
          Math.sign(x) *
          (style.temple - 1) *
          9 *
          spot((temple - 51) / 16, 0) *
          ease(-74, -48, y) *
          ease(-2, -32, y) *
          ease(0, 25, z);
        // Full above the temples, with a flatter slope over the part.
        const flare = (x < 0 ? 2.83 : 2.15) * spot((y + 59) / 21, 0);
        x += Math.sign(x) * ease(46, 64, temple) * flare;
        y += 3 * ease(12, 43, x) * ease(-59, -88, y);
        x -= 6.5 * ease(19, 46, x) * ease(-65, -105, y);
        // Shorter hair hugs the head below the temples.
        const trim = ease(-43, -8, y) * ease(48, 65, temple);
        // Keep the short crown tufts anchored as the longer fringe lifts.
        const free =
          wind *
          (1 - ease(37, 55, temple) * ease(-67, -36, y)) *
          (1 - 0.85 * ease(-78, -96, y) * ease(-20, -44, x));
        x =
          x * widthAt(y) * (1 - (spike ? 0.12 : 0.065) * trim) +
          free * (style.sweep - breeze * 7);
        y = y * style.volume + free * (style.fringe - breeze * 5);
        // Lift the centre of the fringe and leave longer points at the temples.
        if (name === "lock" && z > 35) {
          const tip = ease(-75, -49, y) * ease(-24, -40, y) * ease(35, 60, z);
          y +=
            tip *
            (-2 * spot((x + 8) / 20, 0) + 4 * spot((Math.abs(x) - 48) / 8, 0));
        }
        if (p.wet) {
          // The crown lies flat on the skull.
          y += p.wet * 9 * ease(-84, -112, y);
          x *= 1 - 0.035 * p.wet * ease(-30, -70, y);
          // Wet ends cling together, so the fringe parts into a few points.
          const hang = p.wet * ease(-72, -46, y) * ease(20, 45, z);
          // Each point forms where it will end up, whatever the hair is doing.
          const settled =
            x + free * (look.sweep + 6 - style.sweep + breeze * 7);
          const gather = (settled + 5) / 3.3;
          x -= 3 * hang * Math.sin(gather);
          y += hang * (4 + 8.5 * Math.cos(gather) + 3 * Math.sin(settled / 9));
        }
        // Pull the short ends into the curve of the forehead and temples.
        if (name === "lock" && z > 0 && y > -65) {
          const radius = Math.sqrt((x / 62) ** 2 + ((z + 5) / 69) ** 2);
          const tuck = ease(-65, -38, y) * Math.max(0, 1 - 1 / radius);
          const lateral = ease(36, 55, Math.abs(x));
          x *= 1 - lateral * tuck;
          z -= (z + 5) * tuck;
        }
        // Curve the fringe down onto the forehead before rotating the head.
        if (z > 20 && y < -28 && y > -80) {
          const weight =
            ease(-80, -53, y) *
            ease(-28, -39, y) *
            ease(20, 43, z) *
            ease(65, 44, Math.abs(x)) *
            0.85;
          const high = ease(-46, -74, y);
          const wide = widthAt(y) * style.width * (64 - 8 * high);
          const radius = Math.sqrt(
            (x / wide) ** 2 + ((z + 5) / (68 - 9 * high)) ** 2,
          );
          const pull = weight * Math.max(0, 1 - 1 / radius);
          x *= 1 - 0.82 * pull;
          z -= (z + 5) * pull;
        }
        // Leave room for the tips to lift when nodding into a breeze.
        y += Math.max(0, -110 - y) * 0.39;
      } else if (name === "ear") {
        // Set the ears behind the temples so the far one recedes on a turn.
        z -= 21;
        x +=
          Math.sign(x) * ((style.ears - 1) * 15 - 2.5 + (widthAt(12) - 1) * 60);
        y = 22 + (y - 22) * style.ears;
      } else if (name === "neck") {
        x *= 1 + (style.neck * HEAD_SCALE - 1) * clamp((108 - y) / 23);
      }
      if (torso) {
        // Blend the twist from the collar up to the base of the skull.
        const neck = name === "neck";
        const weight = neck ? ease(119, 48, y) : 0;
        const c = cs + weight * (cn - cs),
          s = ss + weight * (sn - ss);
        const rise = ease(186, 153, y);
        const tilt = lean * (1 - weight);
        view[0] = c * x + s * z + weight * shift;
        // Lift the collar and shoulders together, keeping the bottom anchored.
        const lift = 6 * ease(42, 103, y) * ease(187, 168, y);
        view[1] = y - lift + rise * (tilt * x + body.pitch * 14 - breath);
        view[2] = c * z - s * x - (neck ? 26 * clamp((118 - y) / 26) : 0);
        turned[0] = c * normal[0] + s * normal[2] - tilt * normal[1];
        turned[1] = normal[1] + tilt * normal[0];
        turned[2] = c * normal[2] - s * normal[0];
      } else {
        rotate(
          x * style.width * HEAD_SCALE,
          y * HEAD_SCALE,
          z * HEAD_SCALE,
          view,
        );
        // Give the near cheek more presence than the receding ear on a turn.
        const perspective = perspectiveAt(view[2]);
        view[0] = view[0] * perspective + shift;
        view[1] *= perspective;
        rotate(normal[0], normal[1], normal[2], turned);
      }
      [x, y, z] = view;
      shade[0] = shadeX(x, y, z);
      shade[1] = shadeY(x, y, z);
      shade[2] = toward(x, y, z);
    };
    const cast = (name: Mesh["part"], [a, b, c]: Mesh["triangles"][number]) => {
      const [ax, ay, near] = a.shade;
      const bx = b.shade[0] - ax,
        by = b.shade[1] - ay;
      const dx = c.shade[0] - ax,
        dy = c.shade[1] - ay;
      const nb = b.shade[2],
        nc = c.shade[2];
      const area = bx * dy - by * dx;
      if (area === 0 || (area < 0 && name !== "lock")) return;
      const right = Math.min(SHADE - 1, ax + Math.max(0, bx, dx));
      const bottom = Math.min(SHADE - 1, ay + Math.max(0, by, dy));
      for (
        let j = Math.max(0, Math.ceil(ay + Math.min(0, by, dy)));
        j <= bottom;
        j++
      )
        for (
          let k = Math.max(0, Math.ceil(ax + Math.min(0, bx, dx)));
          k <= right;
          k++
        ) {
          const u = ((k - ax) * dy - (j - ay) * dx) / area,
            v = ((j - ay) * bx - (k - ax) * by) / area;
          if (u < 0 || v < 0 || u + v > 1) continue;
          const d = near + u * (nb - near) + v * (nc - near);
          const index = j * SHADE + k;
          if (d > (lit[index] ?? 0)) lit[index] = d;
        }
    };
    depth.fill(-Infinity, 0, columns ** 2);
    covers.fill(0, 0, columns ** 2);
    lit.fill(-Infinity);
    for (const mesh of model) {
      for (const vertex of mesh.vertices)
        place(mesh.part, !!mesh.spike, vertex);
      rasterize(mesh, cell, columns);
      for (const triangle of mesh.triangles) cast(mesh.part, triangle);
    }

    // Share of the light that gets past everything in front of a point.
    const reach = (x: number, y: number, z: number, bias: number) => {
      const sX = shadeX(x, y, z) - 1,
        sY = shadeY(x, y, z) - 1,
        d = toward(x, y, z) + bias;
      const left = Math.floor(sX),
        top = Math.floor(sY);
      const fx = sX - left,
        fy = sY - top;
      // A two-texel box with fractional edges gives a continuous penumbra.
      let open = 0;
      for (let j = 0; j < 3; j++) {
        const row = (top + j) * SHADE + left;
        const weight = j === 0 ? 1 - fy : j === 2 ? fy : 1;
        for (let i = 0; i < 3; i++) {
          const near = lit[row + i] ?? -Infinity;
          const share = weight * (i === 0 ? 1 - fx : i === 2 ? fx : 1);
          open += near <= d ? share : share * clamp(1 - (near - d) / 5);
        }
      }
      return open / 4;
    };
    const half = unit([sun[0], sun[1], sun[2] + 1]);
    const slope: Point = [0, 0, 0];

    // Hair is laid down in wide blocks, staggered from row to row.
    const blockTone = clamp(style.blocks);
    const tall = Math.max(1, Math.round((2 * style.blocks * scale) / cell));
    const long = Math.max(1, Math.round((5 * style.blocks * scale) / cell));
    const gap = Math.ceil((8 * scale) / cell);
    const isHair = (column: number, row: number) =>
      column >= 0 &&
      row >= 0 &&
      column < columns &&
      row < columns &&
      (covers[row * columns + column] ?? 0) > 4;
    // Nearby strands shade the skin even when the fringe lifts off it.
    const hairShade = (at: number) => {
      let cover = 0;
      for (let n = 1; n <= gap; n++) {
        const above = at - columns * n;
        const offset = Math.round(n * 0.7);
        const weight = (gap + 1 - n) / (gap * (gap + 1));
        if ((covers[above] ?? 0) > 4) cover += weight;
        if ((covers[above - offset] ?? 0) > 4) cover += weight * 0.5;
        if ((covers[above + offset] ?? 0) > 4) cover += weight * 0.5;
      }
      return cover;
    };
    // Hair right at the outline, where it turns away and goes dark.
    const bare = (column: number, row: number) =>
      row < 0 ||
      column < 0 ||
      column >= columns ||
      !covers[row * columns + column];
    const outermost = (column: number, row: number) => {
      for (let n = 1; n <= 2; n++)
        if (
          bare(column + n, row) ||
          bare(column - n, row) ||
          bare(column, row - n)
        )
          return 1.4 - 0.4 * n;
      return 0;
    };
    // Edge-on tips can be thinner than one dab. Join short runs of
    // empty samples between locks, or between a lock and the scalp.
    const span = Math.ceil((5 * scale) / cell);
    const bridge = (at: number, step: number) => {
      let n = 1;
      while (n <= span && !covers[at - n * step]) n++;
      if (n > span) return 0;
      const left = covers[at - n * step] ?? 0;
      for (let j = 1; j <= span + 1 - n; j++) {
        const right = covers[at + j * step];
        if (!right) continue;
        if (left > 4 && right > 4) return n <= j ? -n * step : j * step;
        if (left > 4 && right <= 2) return -n * step;
        if (right > 4 && left <= 2) return j * step;
        break;
      }
      return 0;
    };
    if (style.folds !== folded) {
      folds.fill(-1);
      folded = style.folds;
    }
    // Folds are broad and frayed, never a clean line.
    const foldAt = (x: number, y: number) => {
      const index = x + 160 + 320 * (y - 80);
      const known = folds[index] ?? -1;
      if (known >= 0) return known;
      let fold = 1;
      const fray = 5 * drift(x / 13, y / 9) + 1.5 * drift(x / 5, y / 4);
      for (const [x1, y1, x2, y2, wide, amount] of FOLDS) {
        const dx = x2 - x1,
          dy = y2 - y1;
        const t = clamp(((x - x1) * dx + (y - y1) * dy) / (dx * dx + dy * dy));
        const off =
          far(x - x1 - dx * t + fray, y - y1 - dy * t + fray) /
          (wide * (0.6 + 4.4 * t * (1 - t)));
        if (off < 2.5)
          fold *= 1 + amount * style.folds * 0.86 * Math.exp(-off * off);
      }
      folds[index] = fold;
      return fold;
    };
    // The loops below live in small functions of their own. Browsers only keep
    // the fast version of code that is called often, not of one long function.
    const paintDab = (dab: number) => {
      const startX = (dab % columns) * cell,
        startY = Math.floor(dab / columns) * cell;
      const endX = Math.min(resolution, startX + cell),
        endY = Math.min(resolution, startY + cell);
      let index = dab;
      if (
        !covers[dab] &&
        startY < resolution * 0.55 &&
        Math.abs(startX - resolution / 2) < resolution * 0.37
      ) {
        index += bridge(dab, 1) || bridge(dab, columns);
      }
      const id = covers[index] ?? 0;
      if (id > 4 && long > 1) {
        // Blocks lie flat over the crown and stand upright down the sides.
        // Near the fringe they get short, so slanted strands read as slanted.
        const rowY = (startY + middle - resolution / 2) / scale + MIDDLE;
        const rowX = (startX + middle - resolution / 2) / scale;
        // Short, staggered dabs follow the fringe down toward the temple.
        const temple = rowX < -40 && rowY > -76;
        const up = rowY > -55 || temple;
        const fringe = rowY > -80 && rowX < 25;
        const short = Math.ceil(long * 0.68);
        const across = rowY > -86 ? short : long;
        const w = up ? tall : fringe ? Math.ceil(long * 0.63) : across;
        const h = up
          ? long
          : fringe
            ? Math.ceil(long * 0.55)
            : rowY > -86
              ? short
              : tall;
        const column = dab % columns,
          row = Math.floor(dab / columns);
        const band = up ? column / w : row / h;
        const jog = Math.floor(
          (noise(fringe && !up ? Math.floor(band) : band, 5) + 0.5) * 9,
        );
        const left = up
            ? 0
            : fringe
              ? Math.floor(row / h) * (w >> 1) + (jog >> 2)
              : jog,
          top = up ? jog : 0;
        const from = Math.floor((column + left) / w) * w - left + (w >> 1),
          at = Math.floor((row + top) / h) * h - top + (h >> 1);
        if (isHair(from, at)) index = at * columns + from;
      }
      if (!id) {
        for (let j = startY; j < endY; j++)
          for (let i = startX; i < endX; i++) {
            colors[j * resolution + i] = 0;
            part[j * resolution + i] = 0;
          }
        return;
      }
      // A hair block may straddle a lock and the scalp. Interpret its
      // coordinates using the surface at the sampled centre.
      const name = PARTS[(covers[index] ?? id) - 1];
      const s = index * 6;
      const u = surface[s] ?? 0,
        v = surface[s + 1] ?? 0;
      let nx = surface[s + 2] ?? 0,
        ny = surface[s + 3] ?? 0,
        nz = surface[s + 4] ?? 0,
        open = surface[s + 5] ?? 1;
      // Which way the head itself faces here, before any features.
      const aside = nx * farSide;
      const x = ((index % columns) * cell + middle - resolution / 2) / scale;
      const y =
        (Math.floor(index / columns) * cell + middle - resolution / 2) / scale +
        MIDDLE;
      const z = depth[index] ?? 0;
      let r = 0,
        g = 0,
        b = 0,
        shine = 0,
        sharpness = 18,
        wrap = 0.22,
        bias = 4,
        tone = 0,
        ink = 1;
      const grain =
        style.texture *
        (0.05 * noise(u / 3, v / 4) +
          0.03 * noise(u / 1.5, v / 1.5) +
          0.045 * noise(u / 8, v / 9));

      let hairX = 0,
        hairY = 0;
      if (name === "face" || name === "ear") {
        [r, g, b] = skinTint;
        shine = 0.09;
        if (name === "face") {
          const k =
            (Math.max(
              0,
              Math.min(TALL - 1, Math.round((straight(u, v) + 92) * DETAIL)),
            ) *
              WIDE +
              Math.min(WIDE - 1, Math.round(Math.abs(u) * DETAIL))) *
            3;
          const frontal = clamp(nz * 1.6) * 0.85;
          rotate(
            -(detail[k] ?? 0) * Math.sign(u) * frontal,
            -(detail[k + 1] ?? 0) * frontal,
            0,
            slope,
          );
          nx += slope[0];
          ny += slope[1];
          nz += slope[2];
          open *= detail[k + 2] ?? 1;
          bias = 6;
          const eye = far((Math.abs(u) - style.spacing) / 15, (v + 6) / 5);
          if (eye < 1) shine = 0.1;
        } else {
          // The top of the ear sits in the shade of the sideburn.
          open *= 0.92;
          const shade =
            style.shadow * ease(14, 0, v) * ease(75, 61, Math.abs(u));
          ink *= 1 - 0.22 * shade;
        }
      } else if (name === "neck") {
        const m = u * farSide;
        const lit = ease(-11, -27, m) * ease(151, 102, v);
        const brush =
          style.neckDetail * (0.26 * grain + 0.047 * drift(u / 5, v / 8));
        const groove = spot((m + 34 - (v - 105) * 0.28) / 5, (v - 118) / 28);
        const border = ease(41, 50, Math.abs(u)) * ease(145, 117, v);
        const warmth = style.neckDetail * (20 * groove + 11 * border);
        r = (246 + 107 * brush) * neckTint[0];
        g = (196 + 10 * lit + 242 * brush - warmth) * neckTint[1];
        b = (156 + 11 * lit + 230 * brush - warmth) * neckTint[2];
        shine = 0.04;
        open *= 0.88;
        // The jaw keeps the sky off the throat.
        const chinX = shift + HEAD_SCALE * (sy * 42 - sr * 87);
        const jaw =
          HEAD_SCALE * (87 * cx + 42 * sx) -
          HEAD_SCALE *
            26 *
            (Math.min(60, Math.abs(x - chinX) / HEAD_SCALE) / 51) ** 1.6;
        open *=
          1 -
          (0.12 + 0.36 * ease(-29, 12, u * farSide)) *
            style.shadow *
            Math.exp(-Math.max(0, y - jaw) / 11);
        // Both sides turn away into a dark edge, which slims the neck.
        const side = Math.abs(u) - (u * farSide > 0 ? 0 : 1);
        const rim =
          ease(46, 49, side - Math.max(0, v - 100) * 0.05) *
          ease(131, 112, v) *
          (1 - 0.64 * lit);
        r *= 1 - 0.22 * rim;
        g *= 1 - 0.27 * rim;
        b *= 1 - 0.32 * rim;
        // A warm smudge right under the chin, heavier on the far side.
        const under =
          style.shadow *
          Math.exp(-Math.max(0, y - jaw) / 8) *
          (0.2 + 1.02 * spot((m - 11) / 31, 0));
        r *= 1 - 0.36 * under;
        g *= 1 - 0.48 * under;
        b *= 1 - 0.56 * under;
        // The collar darkens the skin right above it.
        open *= 1 - 0.35 * ease(-14, 2, v - 160 + 0.0115 * u * u);
      } else if (name === "shirt") {
        [r, g, b] = cloth;
        const a = Math.abs(u);
        const drape = Math.sin(u * 0.11 + v * 0.16) * spot((a - 92) / 40, 0);
        nx += 0.2 * drape;
        ny += 0.15 * drape;
        // Worn cotton: broad dabs of lighter and darker black.
        open = 1 + style.texture * noise(u / 9 + v / 7, v / 4) * 0.49;
        // Two ribbed bands, each rolled over, with a deep seam under them.
        const band =
          (surface[s + 5] ?? 0) / Math.max(0.1, style.collarBand) +
          style.texture *
            (1.8 * drift(u / 7, v / 6) + 1.4 * noise(u / 2, v / 2));
        if (band < 16.5) {
          const roll = band < 7 ? band / 7 : (band - 7) / 7.5;
          ny -= 0.55 * Math.cos(clamp(roll) * Math.PI);
          if (band < 1.2 || band > 14.1) ink = 0.36;
          else if (band > 6 && band < 7.9) ink = 0.5;
        } else open *= 1 - 0.3 * ease(23, 16.5, band);
        // Folds are cached per unit of cloth and blended in between.
        const clothX = Math.floor(u),
          clothY = Math.floor(v);
        const partX = u - clothX,
          partY = v - clothY;
        const fold =
          (foldAt(clothX, clothY) * (1 - partX) +
            foldAt(clothX + 1, clothY) * partX) *
            (1 - partY) +
          (foldAt(clothX, clothY + 1) * (1 - partX) +
            foldAt(clothX + 1, clothY + 1) * partX) *
            partY;
        if (band > 16) ink *= fold;
        // Black cloth loses its folds on the far side.
        const dark = u * farSide;
        open *= 1 - 0.7 * ease(-30, 110, dark);
        ink *= 1 - 0.46 * ease(10, 65, dark);
        shine = 0.05;
        sharpness = 6;
        wrap = 0.35;
      } else {
        // Hair: every clump has its own tone, a lit side, an underside in
        // shade, and a root that hides below the clump before it.
        let clump = -0.1 + 0.55 * noise(u / 2, v / 7);
        if (name === "lock") {
          const id = Math.floor(u),
            side = u - id;
          const lane = Math.floor(side * 3);
          clump =
            (id < 900 ? 0.5 * noise(id, 9) : id < 950 ? 0.2 : -0.2) +
            0.24 * ease(0.62, 0.3, side) -
            0.42 * ease(0.6, 0.86, side) -
            0.22 * ease(0.25, 0.02, v) +
            0.12 * ease(0.35, 0.6, v) -
            0.12 * ease(0.8, 1, v) +
            0.43 * style.chop * drift(id * 5 + lane, v * 6.5 + id * 0.37);
        }
        // Undo the turn of the head, so strands stay put while it moves.
        const perspective = perspectiveAt(z);
        const level = (cr * (x - shift) + sr * y) / perspective,
          nod = (cr * y - sr * (x - shift)) / perspective;
        const back = sx * nod + cx * z;
        const restX = (cy * level - sy * back) / HEAD_SCALE,
          restY = (cx * nod - sx * z) / HEAD_SCALE;
        // The painted highlights follow the locks, while the key light stays put.
        hairX = restX;
        hairY = restY;
        // Strands run in arcs around the forehead, level over the crown and
        // upright at the sides, and slowly climb away from the parting.
        const armX = restX - 14 - style.part * 0.5,
          armY = restY + 22;
        const along = Math.atan2(armX, -armY) * 52;
        const reachOut = far(armX * 0.92, armY) + 0.39 * Math.abs(along);
        const waver = 5 * drift(along / 19, restY / 24);
        // Break the sweep into alternating ridges as it curves down the temple.
        const fringe =
          ease(-94, -67, restY) * ease(32, -14, restX) * ease(0, 34, back);
        const strand = ({ width, wave }: typeof dryStrands) => {
          const ring = (reachOut + wave * waver) / width;
          // Stagger the highlights in the direction of growth. These
          // coordinates turn with the head, including on the far temple.
          const lane = strokeCoordinate(ring / 4.3);
          const run = strokeCoordinate(
            along / 6.9 + 0.29 * lane + 0.35 * drift(lane, along / 15),
          );
          const flow =
            0.55 * drift(ring / 4, along / 16) +
            0.21 * drift(ring / 1.5 + 40, along / 8) +
            1.04 * style.chop * drift(lane, run) -
            0.2 * spot((restX - 16 - style.part) / 16, (restY + 69) / 6);
          const ridge =
            fringe > 0
              ? Math.sin(ring * 0.64 + 1.55 * drift(along / 9, ring / 8))
              : 0;
          return 0.66 * flow + fringe * 0.35 * ridge;
        };
        let strands = strand(p.wet < 1 ? dryStrands : wetStrands);
        if (p.wet > 0 && p.wet < 1)
          strands += (strand(wetStrands) - strands) * p.wet;
        tone =
          ((1 - 0.48 * fringe) * clump * style.clumps +
            strands * style.strands) *
          style.contrast;
        if (name === "lock") {
          // Dark at the sides of a tuft, so each one stands apart.
          open *= 0.5 + 0.5 * open;
        }
        shine = name === "lock" ? 0.05 : 0;
        sharpness = 9;
        wrap = 0.3;
        bias = 5;
      }

      const length = far(nx, ny, nz) || 1;
      nx /= length;
      ny /= length;
      nz /= length;
      if (nz < 0 && name === "lock") {
        nx = -nx;
        ny = -ny;
        nz = -nz;
      }
      const facing = nx * sun[0] + ny * sun[1] + nz * sun[2];
      let shadow =
        facing > -wrap ? reach(x + nx * 3, y + ny * 3, z + nz * 3, bias) : 0;
      // The throat picks up light from the chest, so shadows stay soft there.
      if (name === "neck") shadow = 0.87 + 0.13 * shadow;
      const direct = clamp((facing + wrap) / (1 + wrap)) * shadow;
      const sky = (0.5 - 0.2 * ny + 0.12 * nz) * open;
      let level =
        0.12 -
        0.08 * style.shadow +
        sky * (0.92 - 0.3 * style.shadow) +
        direct * (0.3 + 0.27 * style.shadow) +
        style.brightness +
        grain;
      if (id <= 3) {
        // The face splits at the nose: past it everything rests in one shade,
        // except the forehead, which rounds off later, and the patch of cheek
        // that catches light over the bridge.
        if (name === "neck") {
          level += style.neckDetail * throatLight(u * farSide, v);
        }
        // The jaw turns under, but stays in the light.
        if (name === "face")
          level += 0.07 * ease(48, 78, v) * ease(20, -20, u * farSide);
        const high = name === "face" ? ease(-6, -28, v) : 0;
        const from = -0.06 + 0.48 * high;
        const brush = 0.09 * noise(u / 5, v / 11) + 0.05 * noise(u / 3, v / 5);
        let away =
          ease(
            from,
            from + 0.3 + 0.1 * high + (name === "neck" ? 0.68 : 0),
            aside + brush,
          ) * style.split;
        if (name === "face")
          away *= 1 - 0.7 * spot((u * farSide - 30) / 12, (v - 14) / 13);
        // Cheek and temple rest in a lighter shade than the chin.
        const shade = name === "face" ? 0.5 + 0.17 * ease(46, 16, v) : 0.5;
        level += (shade + (level - 0.75) * 0.32 - level) * away;
        if (name === "face")
          level += Math.max(0, shade - level) * 0.75 * ease(0, 0.3, aside);
        const cut = plane(level - grain + 0.018 * noise(u / 5, v / 7));
        level +=
          (cut + grain * 0.4 - level) * style.patches * (id === 3 ? 0.35 : 1);
      }
      // Light passes through hair, so its far side never goes as dark.
      if (id > 4) level += Math.max(0, 0.72 - level) * 0.4;
      // Mix towards a few flat tones, as if laid down with a brush.
      if (style.pixels) {
        const tones = id > 4 ? 9 : 15;
        const flat =
          Math.round(level * tones + noise(u / 5, v / 7) * 0.5) / tones;
        level += (flat - level) * Math.min(1, style.texture * 0.7);
      }
      const glint =
        shine *
        style.gloss *
        shadow *
        clamp(nx * half[0] + ny * half[1] + nz * half[2]) ** sharpness;
      // A little light wraps around the far edge and lifts it off the page.
      const edge = 0.16 * (1 - clamp(nz)) ** 3 * clamp(nx * -sun[0] * 2) * open;
      const table = id <= 3 ? skin : ramps.cloth;
      const step = Math.round(clamp(level / 1.275) * 255) * 3;
      if (id > 4) {
        // A handful of flat hair colours, from burnt roots to sunlit tips.
        const rim =
          0.59 * (1 - clamp(nz)) ** 2 * (1 - 0.75 * ease(0.3, 0.9, -ny));
        // Darker past the part, where the hair falls away from the light.
        const past =
          0.1 *
          ease(5, 55, hairX * farSide) *
          (1 - 0.55 * ease(-60, -30, hairY));
        const side = 0.04 * ease(-66, -30, hairY);
        // Broken bands of light where the sweep curls over the forehead.
        const sweep = hairX * farSide + 0.72 * (hairY + 67);
        const highlight =
          style.gloss *
          (0.13 * spot((sweep + 52) / 11, (hairY + 60) / 15) +
            0.48 * spot((sweep + 7) / 23, (hairY + 99) / 11) +
            0.13 * spot((hairX + 29) / 17, (hairY + 84 + 0.3 * hairX) / 3.4) -
            0.18 * spot((sweep - 18) / 16, (hairY + 64) / 9));
        const hairline =
          ease(-70, -45, hairY) *
          ease(-29, -39, hairY) *
          ease(56, 32, Math.abs(hairX));
        const shortHair = ease(-48, -8, hairY) * ease(43, 58, Math.abs(hairX));
        // Broken, overlapping highlights follow the direction of the left fringe.
        const left = spot((hairX + 36) / 26, (hairY + 63) / 22);
        const arc = hairX + 0.64 * (hairY + 60) - 0.012 * (hairY + 60) ** 2;
        const strokes =
          left *
          style.strands *
          (0.19 * Math.sin(arc * 0.68 + drift(arc / 5, hairY / 8)) +
            0.65 *
              drift(strokeCoordinate(arc / 4), strokeCoordinate(hairY / 5)) -
            0.025);
        const light = clamp(
          0.5 +
            strokes -
            0.06 * shortHair -
            0.09 * hairline +
            highlight +
            tone * (1 - 0.32 * shortHair - 0.25 * hairline) +
            (level - 0.7) * 0.6 -
            rim -
            past -
            // The fringe hangs in the shade of the hair above it.
            0.19 * outermost(dab % columns, Math.floor(dab / columns)) +
            0.09 * ease(-5, 50, -hairX * farSide) +
            0.24 *
              (1 - shortHair) *
              spot((hairX * farSide + 55) / 6, (hairY + 26) / 17) -
            0.24 * spot((hairX + 2) / 16, (hairY + 56) / 13) -
            0.13 * spot((hairX + 17) / 22, (hairY + 71) / 9) +
            0.26 * spot((hairX - 33) / 19, (hairY + 80 - hairX * 0.31) / 3.8) +
            0.1 * spot((hairX + 39) / 10, (hairY + 86 + 0.73 * hairX) / 3) -
            0.16 * spot((hairX + 47) / 12, (hairY + 76 + hairX * 0.44) / 4) +
            0.12 * spot((hairX + 48) / 7, (hairY + 43) / 3.5) +
            side,
        );
        // Keep light continuous on fine hair. The block dial also steps the palette.
        const stepped = Math.round(light * 8) / 8;
        const t = 2 * (light + blockTone * (stepped - light)) - 1;
        const [red, green, blue] = t < 0 ? HAIR_DARK : HAIR_LIGHT;
        r = hairColor[0] * (1 + (red - 1) * Math.abs(t));
        g = hairColor[1] * (1 + (green - 1) * Math.abs(t));
        b = hairColor[2] * (1 + (blue - 1) * Math.abs(t));
        if (p.wet) {
          // Water catches the light on the ridges as pale, narrow streaks.
          const glisten =
            0.8 *
            ease(0.35, 1, p.wet) *
            ease(0.42, 0.75, light) *
            ease(0.06, 0.24, drift((hairX + 0.6 * hairY) / 3.2, hairY / 26));
          r += (250 - r) * glisten;
          g += (212 - g) * glisten;
          b += (160 - b) * glisten;
        }
      } else {
        let red = table[step] ?? 1,
          green = table[step + 1] ?? 1,
          blue = table[step + 2] ?? 1;
        if (name === "face") {
          const turned = facing - (nx * rest[0] + ny * rest[1] + nz * rest[2]);
          const even = 1 + style.brightness + 1.25 * grain;
          // Skin gets redder as it darkens, never grey.
          // Let the temples roll gradually into shade as the head turns.
          const side = style.sidePlane * ease(23, 59, Math.abs(u));
          // Round the cheek into the temple even as it turns toward the light.
          const hollow = spot((Math.abs(u) - 47) / 12, (v - 33) / 15);
          const wrapLight =
            side * (0.15 * facing - 0.17 - 0.1 * (1 - clamp(nz))) -
            style.definition * 0.1 * hollow -
            turnAmount *
              side *
              (0.12 * ease(36, 57, Math.abs(u)) + 0.09 * hollow);
          const roots =
            v < -25 || (v < 8 && Math.abs(u) > 45)
              ? 0.16 * style.shadow * hairShade(dab)
              : 0;
          const underChin =
            style.shadow * ease(60, 81, v) * ease(0.22, 0.85, ny);
          const change = Math.max(
            -0.3,
            Math.min(
              0.16,
              0.32 * turned + wrapLight - roots - 0.17 * underChin,
            ),
          );
          red = even + 0.5 * change + (red - even) * reliefMix;
          green = even + change + (green - even) * reliefMix;
          blue = even + 1.2 * change + (blue - even) * reliefMix;
        }
        r *= red * ink;
        g *= green * ink;
        b *= blue * ink;
      }
      const lift = (glint + edge) * 255;
      // A dab of cloth, hair or neck has a single colour throughout.
      if (id > 2) {
        const color =
          (0xff << 24) |
          (Math.min(255, r + lift) << 16) |
          (Math.min(255, g + lift * 0.86) << 8) |
          Math.min(255, b + lift * 0.68);
        for (let j = startY; j < endY; j++)
          for (let i = startX; i < endX; i++) {
            part[j * resolution + i] = id;
            colors[j * resolution + i] = color;
          }
        return;
      }
      if (cell > 1) measure(dab, columns, id);
      for (let j = startY; j < endY; j++)
        for (let i = startX; i < endX; i++) {
          const at = j * resolution + i;
          // The paint is finer than the dabs, so read it between them.
          const right = (i - startX - middle) / cell,
            below = (j - startY - middle) / cell;
          const h = right < 0 ? 0 : 2,
            w = below < 0 ? 4 : 6;
          const across =
            u + right * (slopes[h] ?? 0) + below * (slopes[w] ?? 0);
          const height =
            v + right * (slopes[h + 1] ?? 0) + below * (slopes[w + 1] ?? 0);
          const pigment = sample(
            across,
            id === 2 ? height + 81 : straight(across, height),
          );
          const red = r * (pigment & 255);
          const green = g * ((pigment >>> 8) & 255);
          const blue = b * ((pigment >>> 16) & 255);
          part[at] = id;
          colors[at] =
            (0xff << 24) |
            (Math.min(255, red + lift) << 16) |
            (Math.min(255, green + lift * 0.86) << 8) |
            Math.min(255, blue + lift * 0.68);
        }
    };
    for (let dab = 0; dab < columns ** 2; dab++) paintDab(dab);

    // One dab wide, or a hairline when the finish is smooth.
    const pen =
      cell > 1 ? cell * style.outline : Math.ceil(scale * 1.25 * style.outline);
    const packed = new Uint32Array(pixels.buffer, pixels.byteOffset, size);
    // Small amounts of neighbouring pigment soften the edges of hair blocks.
    // Read from the original colours so the blend is independent of draw order.
    const softenHair = (i: number, color: number) => {
      const across =
        i % resolution >= cell && (part[i - cell] ?? 0) > 4
          ? (colors[i - cell] ?? color)
          : color;
      const up =
        (part[i - resolution * cell] ?? 0) > 4
          ? (colors[i - resolution * cell] ?? color)
          : color;
      if (color === across && color === up) return color;
      const channel = (shift: number) =>
        (6 * ((color >> shift) & 255) +
          ((across >> shift) & 255) +
          ((up >> shift) & 255)) >>
        3;
      return (
        (0xff << 24) | (channel(16) << 16) | (channel(8) << 8) | channel(0)
      );
    };
    // Blend short hairs into the nearest skin along the temple or ear.
    const fadeWidth = Math.ceil((7 * scale) / cell);
    const fringeWidth = Math.ceil((10 * scale) / cell);
    const blendFringe = (i: number, dab: number) => {
      const color = softenHair(i, colors[i] ?? 0);
      const stride = resolution * cell;
      const col = i % resolution;
      const nearTemple = i / size > 0.27;
      const inward = col < resolution / 2 ? cell : -cell;

      for (let n = 1; n <= fringeWidth; n++) {
        const below = i + stride * n;
        const across = i + inward * n;
        const temple = nearTemple && n <= fadeWidth && part[across] === 1;
        const ear = part[below] === 2;
        if (!temple && !ear && part[below] !== 1) continue;
        const skin = colors[temple && !ear ? across : below] ?? color;
        const fine = part[i - cell] === 1 && part[i + cell] === 1;
        // Use the underlying skin coordinates so the fade follows the brow.
        const height = surface[(dab + n * columns) * 6 + 1] ?? 0;
        const brow = temple || ear ? 0 : ease(-27, -44, height);
        const reach = fadeWidth + (fringeWidth - fadeWidth) * brow;
        const opacity = fine
          ? 0.96
          : ear
            ? 0.78
            : temple
              ? 0.7
              : 0.65 - 0.09 * brow;
        const mix = opacity * ease(reach + 1, 0, n);
        const channel = (shift: number) =>
          ((color >> shift) & 255) * (1 - mix) + ((skin >> shift) & 255) * mix;
        return (
          (0xff << 24) | (channel(16) << 16) | (channel(8) << 8) | channel(0)
        );
      }
      return color;
    };
    const trace = (i: number) => {
      let color = colors[i] ?? 0;
      let alpha = 255;
      // The jaw and ears get a contour where they stand clear of what is behind.
      const id = part[i] ?? 0;
      if (style.outline && id === 3) {
        // A dark line under the jaw that softens into the throat.
        const drop = style.jawLine * Math.max(1, pen);
        let ink = 0;
        for (let step = 1; step <= drop * 2.25; step++) {
          if (part[i - resolution * step] !== 1) continue;
          ink = 1 - ease(drop * 0.65, drop * 2.25, step);
          break;
        }
        if (ink)
          color =
            (0xff << 24) |
            ((((color >> 16) & 255) * (1 - 0.69 * ink)) << 16) |
            ((((color >> 8) & 255) * (1 - 0.81 * ink)) << 8) |
            ((color & 255) * (1 - 0.85 * ink));
      }
      // The outline is a deep version of whatever it surrounds. Its weight
      // wanders a little, like a pen line.
      const press = color
        ? 0
        : pen *
          (1 +
            0.3 *
              drift(
                (i % resolution) / (13 * scale),
                Math.floor(i / resolution) / (13 * scale),
              ));
      for (let step = cell; step <= pen && !color; step += cell) {
        const row = step * resolution;
        const slant = Math.round(step * 0.71);
        const corner = slant * resolution;
        const near =
          colors[i - step] ||
          colors[i + step] ||
          colors[i - row] ||
          colors[i + row] ||
          colors[i - corner - slant] ||
          colors[i - corner + slant] ||
          colors[i + corner - slant] ||
          colors[i + corner + slant];
        if (!near) continue;
        // It thins out towards the paper, so the figure has no hard rim.
        alpha =
          255 *
          (cell > 1 ? 1 : 0.9 * clamp((press - step + 1.5) / press) ** 1.5);
        color =
          (0xff << 24) |
          ((((near >> 16) & 255) * 0.45) << 16) |
          ((((near >> 8) & 255) * 0.34) << 8) |
          ((near & 255) * 0.3);
      }
      // Canvas pixels are stored as red, green, blue, alpha.
      packed[i] = color
        ? (alpha << 24) |
          ((color & 255) << 16) |
          (color & 0xff00) |
          ((color >> 16) & 255)
        : 0;
    };
    const contour = (dab: number) => {
      const column = dab % columns,
        row = Math.floor(dab / columns);
      const id = covers[dab] ?? 0;
      // Paper with nothing around it, or paint that never gets a line.
      const reachable = Math.ceil(pen / cell);
      let plain = id > 0;
      // Only neck dabs within reach of the chin need the per-pixel shadow.
      if (id === 3 && style.outline) {
        const reach = Math.ceil(
          (style.jawLine * Math.max(1, pen) * 2.25) / cell,
        );
        for (let j = 1; plain && j <= reach; j++)
          plain = covers[dab - j * columns] !== 1;
      }
      if (!id) {
        plain = true;
        for (let j = -reachable; plain && j <= reachable; j++)
          for (let i = -reachable; plain && i <= reachable; i++)
            plain =
              !colors[
                Math.max(0, Math.min(columns - 1, row + j)) *
                  cell *
                  resolution +
                  Math.max(0, Math.min(columns - 1, column + i)) * cell
              ];
      }
      const endX = Math.min(resolution, (column + 1) * cell),
        endY = Math.min(resolution, (row + 1) * cell);
      const fringe =
        id > 4
          ? blendFringe(row * cell * resolution + column * cell, dab)
          : undefined;
      for (let j = row * cell; j < endY; j++)
        for (let i = column * cell; i < endX; i++) {
          const at = j * resolution + i;
          if (!plain) trace(at);
          else {
            const color = fringe ?? colors[at] ?? 0;
            packed[at] = color
              ? (0xff << 24) |
                ((color & 255) << 16) |
                (color & 0xff00) |
                ((color >> 16) & 255)
              : 0;
          }
        }
    };
    for (let dab = 0; dab < columns ** 2; dab++) contour(dab);
    if (!p.glasses) return;

    // Lay a colour over what is already painted, paper included.
    const cover = (at: number, tone: Point, amount: number) => {
      const below = packed[at] ?? 0;
      const under = (below >>> 24) / 255;
      const alpha = amount + under * (1 - amount);
      if (!alpha) return;
      const channel = (n: 0 | 1 | 2) =>
        Math.round(
          (tone[n] * amount +
            ((below >>> (n * 8)) & 255) * under * (1 - amount)) /
            alpha,
        );
      packed[at] =
        (Math.round(alpha * 255) << 24) |
        (channel(2) << 16) |
        (channel(1) << 8) |
        channel(0);
    };
    // The glasses sit on a flat plane in front of the eyes, so every pixel maps
    // straight back onto them. They come down from the forehead as they fade in.
    const faint = 1 - p.glasses;
    const drop = -26 * faint;
    const seen = 1 - faint ** 2;
    const pin = (x: number, y: number, z: number): Point => {
      const out: Point = [0, 0, 0];
      rotate(x * style.width * HEAD_SCALE, y * HEAD_SCALE, z * HEAD_SCALE, out);
      const near = perspectiveAt(out[2]);
      return [
        resolution / 2 + (out[0] * near + shift) * scale,
        resolution / 2 + (out[1] * near - MIDDLE + drop) * scale,
        out[2],
      ];
    };
    const front = 67;
    const zero = pin(0, 0, front),
      right = pin(1, 0, front),
      below = pin(0, 1, front);
    const xx = right[0] - zero[0],
      xy = right[1] - zero[1],
      yx = below[0] - zero[0],
      yy = below[1] - zero[1];
    const turn = xx * yy - xy * yx;
    const unitSize = Math.sqrt(Math.abs(turn));
    // While still faint, a warmer brown keeps the skin from turning green.
    const FRAME: Point = [44 + 76 * faint, 27 + 23 * faint, 20 + 8 * faint];
    // Slightly soft edges tighten to a single pixel on the way.
    const blur = 5 * faint;
    const spread = 1 + blur * unitSize;
    const smooth = Math.min(1, spread - 1);
    // How much of a pixel lies inside an edge, `depth` pixels past it.
    const within = (depth: number) => {
      const t = clamp(0.5 + depth / spread);
      return t + (t * t * (3 - 2 * t) - t) * smooth;
    };
    // The same for a line, which thins out as its two edges blur together.
    const rim = RIM * unitSize;
    const stroke = (away: number) =>
      seen * (within(rim - away) - within(-rim - away));
    // The arms run back over the ears and slip under the hair.
    for (const side of [-1, 1]) {
      const from = pin(side * HINGE, LENS.y - 6, front),
        to = pin(side * 64, LENS.y - 3, 0);
      const dx = to[0] - from[0],
        dy = to[1] - from[1];
      const thick = rim + spread / 2;
      for (
        let j = Math.max(0, Math.floor(Math.min(from[1], to[1]) - thick - 1));
        j <= Math.min(resolution - 1, Math.max(from[1], to[1]) + thick + 1);
        j++
      )
        for (
          let i = Math.max(0, Math.floor(Math.min(from[0], to[0]) - thick - 1));
          i <= Math.min(resolution - 1, Math.max(from[0], to[0]) + thick + 1);
          i++
        ) {
          const t = clamp(
            ((i - from[0]) * dx + (j - from[1]) * dy) / (dx * dx + dy * dy),
          );
          const amount = stroke(
            far(i - from[0] - dx * t, j - from[1] - dy * t),
          );
          const dab = Math.floor(j / cell) * columns + Math.floor(i / cell);
          const z = from[2] + (to[2] - from[2]) * t;
          if (amount && z > (depth[dab] ?? 0) - 4)
            cover(j * resolution + i, FRAME, amount);
        }
    }
    const reachX = (HINGE + 4) * Math.abs(xx) + 26 * Math.abs(yx) + spread / 2,
      reachY = (HINGE + 4) * Math.abs(xy) + 26 * Math.abs(yy) + spread / 2;
    const lastRow = Math.min(resolution - 1, zero[1] + reachY),
      lastColumn = Math.min(resolution - 1, zero[0] + reachX);
    for (let j = Math.max(0, Math.floor(zero[1] - reachY)); j <= lastRow; j++)
      for (
        let i = Math.max(0, Math.floor(zero[0] - reachX));
        i <= lastColumn;
        i++
      ) {
        const at = j * resolution + i;
        const x = ((i - zero[0]) * yy - (j - zero[1]) * yx) / turn,
          y = ((j - zero[1]) * xx - (i - zero[0]) * xy) / turn;
        // A soft shadow on the skin, away from the light.
        if (part[at] === 1) {
          const shade = clamp(1 - frame(x + 2 * farSide, y - 4) / (3 + blur));
          if (shade) cover(at, [122, 66, 40], 0.3 * shade * p.glasses ** 2);
        }
        // The glass follows the frame, or its glare shows up on bare skin.
        const inside = p.glasses ** 3 * within(-lens(x, y) * unitSize);
        if (inside) {
          // Two slanted streaks of light on clear glass.
          const streak = Math.abs(x) - LENS.x + 0.8 * (y - LENS.y);
          const glare =
            0.2 * spot((streak + 17) / 4, 0) +
            0.12 * spot((streak + 8) / 1.6, 0);
          cover(at, [255, 250, 240], inside * (0.02 + glare));
        }
        const amount = stroke((frame(x, y) + RIM) * unitSize);
        if (amount) {
          // The top of the rim catches the light.
          const top = ease(LENS.y + 4, LENS.y - LENS.tall, y);
          cover(
            at,
            [FRAME[0] + 44 * top, FRAME[1] + 28 * top, FRAME[2] + 18 * top],
            amount,
          );
        }
      }
  };
}
