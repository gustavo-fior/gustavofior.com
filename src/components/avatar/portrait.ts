import { type Look, type Pose, SUNBURN } from "./look";
import { seam } from "./model";

function channels(hex: string) {
  const n = Number.parseInt(hex.slice(1, 7), 16);
  return [n >> 16, (n >> 8) & 255, n & 255] as const;
}
export function mix(a: string, b: string, amount: number) {
  const to = channels(b);
  const value = channels(a).map((v, i) =>
    Math.round(v + ((to[i] ?? 0) - v) * amount)
      .toString(16)
      .padStart(2, "0"),
  );
  return `#${value.join("")}`;
}

// A line that swells and tapers: [across, down, width].
type Stroke = readonly (readonly [number, number, number])[];

// Both eyes, drawn separately because no face is a mirror image. Coordinates run
// outward from the middle of the eye, and down from the middle of the face.
// Each lid point gives x, upper edge, lash weight and lower edge.
const EYES = {
  left: {
    lids: [
      [-14.65, -5.96, 1.18, -5.96],
      [-12, -7.5, 1.7, -5.73],
      [-7, -10.14, 1.65, -5.18],
      [-2, -12.26, 1.56, -4.17],
      [2.6, -12.13, 1.55, -4.07],
      [7.5, -10.28, 1.62, -4.37],
      [11.3, -8.04, 1.69, -4.72],
      [14, -6.42, 1.87, -4.88],
      [16.55, -4.38, 1.34, -4.38],
    ],
    fold: [
      [-14.1, -10.4, 0.45],
      [-11.4, -12.4, 1.52],
      [-8.1, -14.08, 1.27],
      [-4.3, -15.52, 1.18],
      [-0.6, -16.29, 1.08],
      [3.2, -16.32, 1.14],
      [6.1, -15.87, 0.92],
      [10.4, -13.88, 1.35],
      [14.6, -10.18, 1.42],
      [17.1, -9.65, 0.8],
      [21, -9.64, 0.15],
    ],
    bag: [
      [-13.6, -4.1, 0.35],
      [-9.8, -1.97, 2.85],
      [-4.2, -0.29, 3.05],
      [2.3, 0.84, 1.5],
      [9, 1.1, 0.29],
      [13, 1.34, 0.12],
    ],
    brow: "M-16 -20.5 L-15 -23.9 L-12.7 -24.4 L-11.4 -26 L-4 -26.9 L1 -26.6 L8 -25.6 L15 -23.7 L20.8 -20 L22 -16.9 Q17 -22.3 11 -22.7 L6 -23.4 L-0.5 -22.7 L-7.3 -21.7 L-10 -21.5 L-13 -20.2Z",
    iris: [-0.04, -8.19],
    lid: "#f5cb9c",
    under: "#bd7b51",
  },
  right: {
    lids: [
      [-13.6, -4.94, 1.22, -4.94],
      [-10.8, -7.04, 1.68, -5.13],
      [-7.1, -9.48, 1.57, -4.78],
      [-2.7, -11.47, 1.57, -3.75],
      [2.4, -11.08, 1.66, -3.32],
      [7.1, -9.17, 1.73, -3.37],
      [11.3, -7.46, 1.58, -3.75],
      [14, -5.77, 1.87, -3.98],
      [16.5, -4.51, 1.36, -4.51],
    ],
    fold: [
      [-13.4, -10, 0.54],
      [-11.2, -12.16, 1.26],
      [-7.8, -13.55, 1.52],
      [-4.6, -14.68, 1.02],
      [-1.1, -15.26, 1.27],
      [3.6, -15.05, 1.13],
      [7.8, -13.81, 0.94],
      [11.7, -12.4, 1.12],
      [15.3, -10.28, 1.48],
      [17.36, -7.94, 1.32],
      [19.7, -7.52, 0.1],
    ],
    bag: [
      [-12.5, -3.5, 0.26],
      [-5.8, -1.34, 1.56],
      [1, 0.57, 2.04],
      [7.4, 2.02, 1.31],
      [14, 1.66, 0.63],
      [18, 0.15, 0.15],
    ],
    brow: "M-13.7 -21.1 L-12.2 -24 L-8.2 -25.1 L-6 -26.8 L2 -27.1 L7.4 -26.5 Q13.6 -25 18 -22.4 L22.4 -19.8 L23.4 -16.6 L20.4 -18 Q16 -20.8 11 -21.6 L1 -22 Q-7 -21.8 -12.6 -21.6Z",
    iris: [0.72, -7.14],
    lid: "#efba8f",
    under: "#b07a57",
  },
} as const;

// Paint in face coordinates. The rasterizer interpolates these coordinates
// across the sculpt, so the features follow the surface when the head turns.
export function portrait(density = 3) {
  const makeCanvas = () =>
    typeof document === "undefined"
      ? new OffscreenCanvas(1, 1)
      : document.createElement("canvas");
  const canvas = makeCanvas();
  const half = 128;
  canvas.width = canvas.height = 2 * half * density;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) throw new Error("Canvas unavailable");
  const c = ctx;
  c.scale(density, density);
  c.translate(half, half);
  function fill(color: string | CanvasGradient, path: string) {
    c.fillStyle = color;
    c.fill(new Path2D(path));
  }
  function line(color: string, width: number, path: string) {
    c.strokeStyle = color;
    c.lineWidth = width;
    c.stroke(new Path2D(path));
  }
  function wash(color: string, x: number, y: number, w: number, h: number) {
    c.save();
    c.translate(x, y);
    c.scale(w, h);
    const g = c.createRadialGradient(0, 0, 0, 0, 0, 1);
    g.addColorStop(0, color);
    g.addColorStop(1, `${color.slice(0, 7)}00`);
    c.fillStyle = g;
    c.fillRect(-1, -1, 2, 2);
    c.restore();
  }
  // One smooth outline around a tapering line.
  function ribbon(color: string | CanvasGradient, stroke: Stroke, thick = 1) {
    const top: string[] = [],
      bottom: string[] = [];
    for (let i = 0; i < stroke.length; i++) {
      const [x, y, w] = stroke[i] ?? [0, 0, 0];
      const a = stroke[Math.max(0, i - 1)] ?? [0, 0, 0],
        b = stroke[Math.min(stroke.length - 1, i + 1)] ?? [0, 0, 0];
      const dx = b[0] - a[0],
        dy = b[1] - a[1];
      const half = (w * thick) / 2 / (Math.hypot(dx, dy) || 1);
      top.push(`${x + dy * half} ${y - dx * half}`);
      bottom.push(`${x - dy * half} ${y + dx * half}`);
    }
    fill(color, `M${curve(top)} L${curve(bottom.reverse())}Z`);
  }
  // Runs through the points, rounded in between.
  function curve(points: string[]) {
    const xy = points.map((p) => p.split(" ").map(Number));
    let path = points[0] ?? "";
    for (let i = 1; i < xy.length; i++) {
      const [ax = 0, ay = 0] = xy[Math.max(0, i - 2)] ?? [],
        [bx = 0, by = 0] = xy[i - 1] ?? [],
        [cx = 0, cy = 0] = xy[i] ?? [],
        [dx = 0, dy = 0] = xy[Math.min(xy.length - 1, i + 1)] ?? [];
      path += ` C${bx + (cx - ax) / 6} ${by + (cy - ay) / 6} ${cx - (dx - bx) / 6} ${cy - (dy - by) / 6} ${cx} ${cy}`;
    }
    return path;
  }
  function eye(side: number, p: Pose, s: Look) {
    const own = side < 0 ? EYES.left : EYES.right;
    // Only one eye winks.
    const wink = side < 0 ? p.wink : 0;
    const awake = (1 - p.blink) * (1 - p.doze) * (1 - wink);
    const open =
      awake *
      (1 - 0.2 * p.annoyed) *
      (s.openness / 0.84) *
      (1 - 0.14 * Math.max(0, side * s.eyeUneven));
    const lift = (side < 0 ? 1.7 : 1.1) * (p.smile - 0.75);
    const deep = side * s.light < 0;
    c.save();
    c.translate(side * s.spacing, -lift - (side > 0 ? 0.36 : 0.48));
    // Compensate for the near temple stretching the painted outer corner.
    c.scale(
      ((side * s.eyeSize) / 0.93) *
        (1 - 0.38 * Math.min(0.5, Math.max(0, -side * p.yaw))),
      1,
    );

    // The socket sits in shade between brow and lid, deepest by the nose.
    c.save();
    c.globalAlpha = Math.min(1, s.socket);
    if (deep) {
      wash("#a0694788", 4, -18, 25, 10);
      wash("#61382077", -14, -13, 11, 12);
      wash("#814c2f8c", -11, -18, 10, 9);
      wash("#97604095", 12, -8, 10, 7);
      wash("#a0684688", 20, -12, 8, 11);
      wash("#743e23a1", -19, -13, 5.2, 10);
      wash("#84502cb0", -14, -17.4, 9, 5);
      wash("#9a624280", -19, -2, 4.4, 11);
    } else {
      wash("#a765437b", 2, -19.4, 23, 10);
      wash("#ab6043a8", 17, -13, 8, 11);
      wash("#ffe2b9dd", 2, -17, 15, 6);
      wash("#ffdfb6c2", 11, -21, 9, 5);
      wash("#ffe2bda0", 23, -21, 8, 14);
      wash("#ffcda0a0", 19, -13, 7, 7);
      wash("#a46646a6", 20, -10, 5, 9);
      wash("#be78529a", -17, -15, 6, 9);
      wash("#b67850a0", -12, -18, 10, 5);
      wash("#ad7351bd", 20, -14.4, 5, 8);
      wash("#c08a68a0", 15, -17, 8, 6);
    }
    wash(deep ? "#8f573b88" : "#bd765088", -11, -19, 10, 8);
    wash(deep ? "#ce8e6580" : "#e9a36c80", 12, -12, 8, 5);
    c.restore();

    // Brow: two tones in broad patches, blunt by the nose, thin at the end.
    c.save();
    const browDrop = 2.6 * wink + 2 * p.doze + 3.4 * p.annoyed;
    c.translate(0, 0.5 - s.browHeight - 24 + p.gazeY * 1.55 + browDrop);
    c.scale(side < 0 ? 0.99 : 0.95, s.browWeight / 1.18);
    c.translate(0, 24);
    const browTilt = 0.06 * (s.browArch - 1) - 0.27 * p.annoyed;
    c.transform(1, browTilt, 0, 1, 0, 0);
    const brow = new Path2D(own.brow);
    c.lineJoin = "round";
    c.strokeStyle = `${s.browColor}38`;
    for (const width of [2.4, 1.2]) {
      c.lineWidth = width * s.browSoft;
      c.stroke(brow);
    }
    c.fillStyle = s.browColor;
    c.fill(brow);
    if (s.browTail > 1) {
      c.save();
      c.beginPath();
      c.rect(8, -40, 30, 40);
      c.clip();
      c.strokeStyle = s.browColor;
      c.lineWidth = 3 * (s.browTail - 1);
      c.stroke(brow);
      c.restore();
    }
    c.save();
    c.clip(brow);
    const dark = mix(s.browColor, "#4a1d00", 0.42),
      warm = mix(s.browColor, "#e79a48", 0.42);
    wash(`${dark}d0`, -6, -23, 12, 4);
    wash(`${dark}a0`, -15, -21, 6, 3);
    wash(`${dark}b0`, 21, -18.6, 5, 4);
    wash(`${warm}b0`, 9, -26.4, 7, 2.4);
    wash(`${warm}90`, 5, -22.6, 6, 2);
    wash(`${warm}70`, -10, -26, 6, 2);
    c.globalAlpha = Math.min(1, s.browHairs);
    for (let i = 0; i < 56; i++) {
      const at = ((i * 0.618) % 1) * 38 - 16;
      const y = 0.006 * (at + 2) ** 2 - 27 + ((i * 0.37) % 1) * 6;
      line(i % 2 ? dark : warm, 0.6, `M${at} ${y} l3 ${-1.1 + (at + 18) / 20}`);
    }
    c.restore();
    c.restore();

    const up = Math.max(0, -p.gazeY);
    const diagonal = Math.min(1, up * Math.abs(p.gazeX));
    const outward = side * p.gazeX;
    c.rotate(-0.16 * s.eyeTilt);
    // Lift the outside corner around the eye centre when looking diagonally.
    c.translate(0, -8 - side * 0.57 * diagonal);
    c.rotate(-diagonal * (0.06 + 0.015 * outward));
    c.translate(0, 8 + p.gazeY * 0.52 * open);
    // Both edges share their endpoints through the entire blink. The upper
    // lid follows the gaze and the smiling cheek lifts the lower lid.
    const rest = side < 0 ? -5.3 : -4.4;
    const raise = ((s.squint - 0.5) * 4 + lift + 3.2 * p.annoyed) * open;
    const follow = p.gazeY * open * (p.gazeY > 0 ? 2.2 : 1.05);
    const lash: [number, number, number][] = [];
    const lower: [number, number, number][] = [];
    for (const [x, top, weight, bottom] of own.lids) {
      const middle = Math.max(0, 1 - (x / 13) ** 2);
      // A wink curves up over the cheek, sleepy lids hang down.
      const closed = bottom + (0.55 - 4.2 * wink + 1.4 * p.doze) * middle;
      const upperY = closed + (top - closed) * open + follow * middle;
      const lowerY =
        closed +
        (bottom - closed) * open +
        (follow * (p.gazeY > 0 ? 0.74 : 0.59) - raise) * middle;
      lash.push([x, upperY, weight * (1 + 0.55 * wink + 0.3 * p.doze)]);
      lower.push([x, Math.max(upperY, lowerY), 0]);
    }
    const at = (stroke: Stroke) => stroke.map(([x, y]) => `${x} ${y}`);
    const rim = `M${curve(at(lash))} L${curve(at(lower).reverse())}Z`;

    // The lid between fold and lashes, then the fold itself.
    wash(deep ? "#cf956dc0" : "#eeb387b0", 1, rest - 7.6 * open, 16, 4);
    c.save();
    c.globalAlpha = Math.min(1, (0.3 + 0.7 * awake) * s.lidFold);
    const crease = own.fold.map(
      ([x, y, w]) =>
        [x, y + 2.4 * (1 - Math.min(1, open)) + follow * 0.48, w] as const,
    );
    // The crease casts shade into the socket. A sliver of skin catches
    // light just below it, separating the fold from the lashes.
    const rimLight = crease.map(
      ([x, y, w]) => [x, y + (x > 6 ? 1.7 : 1.32), w] as const,
    );
    ribbon(deep ? "#dfab8580" : "#ffd4a776", rimLight, 1.65);
    ribbon(deep ? "#6a36264a" : "#a65f394d", crease, 2.7);
    // The outer fold disappears into the shadow at the temple.
    const foldInk = c.createLinearGradient(-14, 0, 21, 0);
    foldInk.addColorStop(0, deep ? "#64351d" : "#794020");
    foldInk.addColorStop(0.27, deep ? "#683519c7" : "#9254329c");
    foldInk.addColorStop(0.52, deep ? "#572708f0" : "#783609ec");
    foldInk.addColorStop(0.83, deep ? "#52220fe8" : "#733611ed");
    foldInk.addColorStop(1, "#99522f5c");
    ribbon(foldInk, crease, 0.5 + 0.5 * s.lidFold);

    ribbon("#5c290a90", crease.slice(0, 3), 0.8);
    ribbon("#57270e77", crease.slice(7), 0.78);
    // The lit side catches a short broken highlight. On the other side,
    // the fold doubles back into the shadow near the nose.
    if (deep) {
      ribbon(
        "#74382548",
        crease
          .slice(1, 6)
          .map(([x, y, w]) => [x - 0.6, y - 1.05, w * 0.8] as const),
      );
    } else {
      ribbon("#ffe4bd78", rimLight.slice(2, 6), 0.95);
      wash("#cc8c6245", 8, -14.4, 2.2, 1.6);
    }
    c.restore();

    // The lower lid catches light, and shade hangs below it.
    c.save();
    c.globalAlpha = Math.min(1, s.eyeBags);
    wash(`${own.under}70`, 0, 1, 17, 5);
    wash(deep ? "#955d40a0" : "#bc74587c", -6, -1.5, 8, 4);
    wash(deep ? "#84513090" : "#c4885e78", 13, -2, 9, 4);
    wash(deep ? "#eeb48a80" : "#ffe9bda0", 3, 4, 12, 3);
    wash(deep ? "#8c573f76" : "#c6886068", 1, 1.9, 12, 2.5);
    ribbon(`${own.under}40`, own.bag, 2);
    ribbon(`${own.under}60`, own.bag, 1.5);
    ribbon(`${own.under}80`, own.bag, 1);
    ribbon(`${own.under}70`, own.bag, 0.6);
    c.restore();
    // The smiling cheek pushes the outer half of the lower lid up.
    const ledge = lower.map(
      ([x, y], i) =>
        [
          x * 0.96,
          y + 1.15 + 0.066 * x,
          i === 0 || i === lower.length - 1 ? 0.2 : 2.25 - 0.055 * x,
        ] as const,
    );
    c.save();
    c.globalAlpha = 1 - 0.5 * up;
    ribbon(`${own.lid}50`, ledge, 1.56);
    ribbon(`${own.lid}70`, ledge, 1.2);
    ribbon(`${own.lid}74`, ledge, 0.65);
    c.restore();

    c.save();
    c.globalAlpha = Math.min(1, s.eyeBags) * open;
    if (side < 0) {
      ribbon("#9d552c8d", [
        [-12, -3, 0.25],
        [-8, -1.89, 0.98],
        [-3, 0.12, 0.91],
        [4, 0.5, 0.12],
      ]);
      wash("#ffeac18e", 7, -2.31, 9, 1.6);
      wash("#ae603d8a", 13, -4.03, 4.8, 1.8);
    } else {
      ribbon("#78422636", [
        [-9, -2, 0.22],
        [-3, -0.4, 0.87],
        [6, 1.56, 1.35],
        [12, 1.14, 0.53],
        [16, 0, 0.12],
      ]);
      wash("#fbd1a28a", 2, -1.54, 9, 1.65);
    }
    c.restore();

    if (open > 0.12) {
      c.save();
      c.clip(new Path2D(rim));
      const white = c.createLinearGradient(-15, 0, 17, 0);
      white.addColorStop(0, "#b9775a");
      white.addColorStop(0.14, "#deaf8a");
      white.addColorStop(0.24, deep ? "#c4ac98" : "#e0cdb5");
      white.addColorStop(0.34, deep ? "#ad9d89" : "#c6b9a5");
      white.addColorStop(0.66, "#c1b9aa");
      white.addColorStop(0.8, "#a99d8f");
      white.addColorStop(1, "#8b5b40");
      c.fillStyle = white;
      c.fillRect(-18, -20, 40, 26);
      wash("#b8785690", 11, rest, 7, 1.4);
      wash("#b8785690", -10, rest - 0.4, 6, 1.2);
      c.save();
      c.translate(
        own.iris[0] +
          side * p.gazeX * (4.85 - 0.36 * up) +
          Math.abs(p.gazeX) * (0.74 - 0.4 * up),
        own.iris[1] + p.gazeY * (p.gazeY > 0 ? 2.78 : 1.09 - 0.13 * outward),
      );
      c.scale(s.irisSize / 0.96, s.irisSize / 0.96);
      const disc = (r: number, tone: string, y = 0) => {
        c.beginPath();
        c.arc(0, y, r, 0, Math.PI * 2);
        c.fillStyle = tone;
        c.fill();
      };
      disc(5.66, mix(s.eyeColor, "#10181c", 0.45));
      disc(5.08, mix(s.eyeColor, "#141a1a", 0.14));
      // Light pools low in the iris, with darker spokes through it.
      wash(`${mix(s.eyeColor, "#8fb4c4", 0.3)}a0`, side * 2.6, 2.2, 3.4, 2.6);
      wash(`${mix(s.eyeColor, "#8fb4c4", 0.22)}90`, -side * 3, 1, 2.4, 3);
      for (let i = 0; i < 9; i++) {
        const angle = i * 0.7 + 0.2;
        const x = Math.cos(angle),
          y = Math.sin(angle);
        line("#1a2a3460", 0.5, `M${x * 2.4} ${y * 2.4} L${x * 5} ${y * 5}`);
      }
      disc(3.1, "#0b101270", -0.6);
      disc(2.32, "#070a0b", -0.17);
      wash("#fff4d6a5", -side * 2.45, -0.4, 1.22, 1.05);
      wash("#9ec7d65a", side * 1.6, 3.1, 2.3, 0.9);
      wash("#dec9a570", -side * 4.4, 3.2, 1.7, 1.35);
      c.restore();
      // The upper lid shades the eyeball.
      ribbon("#210e0974", lash, 2.2);
      ribbon(
        deep ? "#bf8a6833" : "#e3ab7344",
        lower.map(([x, y]) => [x, y, 1.55] as const),
      );
      c.restore();
      ribbon(
        "#84492e72",
        lower.map(([x, y]) => [x, y, 0.38 + Math.abs(x) * 0.038] as const),
      );
    }
    // Lashes: a heavy line that thins out at both corners.
    ribbon("#5a2a1658", lash, 1.66 * s.lashes);
    const lashInk = c.createLinearGradient(9, 0, 17, 0);
    lashInk.addColorStop(0, "#1c0c05");
    lashInk.addColorStop(0.55, "#331506e9");
    lashInk.addColorStop(1, "#3a1b0acc");
    ribbon(lashInk, lash, s.lashes);
    // The lid ends at the canthus. Beyond it a separate fold runs into
    // the cheek, short and broken on the left, longer on the right.
    c.globalAlpha = Math.min(1, open);
    wash(deep ? "#78422a77" : "#b46d42ae", 16, rest - 0.75, 9, 5);
    if (side < 0) {
      ribbon("#7745239b", [
        [16.95, -7.04, 0.26],
        [18.65, -6.78, 1.08],
        [21.4, -7.24, 0.46],
      ]);
      wash("#8b442965", 16.1, -5.65, 4.5, 2.6);
      wash("#ffdaa873", 19.8, -4.5, 4, 1.6);
      ribbon("#401b09e5", [
        [13, -6.8, 0.6],
        [15.4, -5.31, 1.52],
        [16.82, -4.06, 0.5],
      ]);
      wash("#f8c58c53", 11, -3.7, 6, 2.15);
    } else {
      ribbon("#291007e6", [
        [13.2, -6.15, 0.55],
        [16.5, -4.51, 1.69],
        [18.5, -4.12, 0.98],
        [20.6, -4.03, 0.08],
      ]);
      ribbon("#90543268", [
        [17.8, -6.5, 0.2],
        [20, -6.04, 0.72],
        [23, -6.33, 0.1],
      ]);
      wash("#74371857", 16.8, -6.32, 5.1, 1.9);
      wash("#ebaf7d94", 17.4, -2.68, 5.7, 1.9);
      wash("#834d332a", 16.6, -2.2, 8, 4.2);
      wash("#ffd8a33e", 4.4, -2.07, 7.5, 1.7);
    }
    ribbon(deep ? "#efb7885b" : "#ffdda568", [
      [-10, rest + 1, 0.2],
      [-4, rest + 1.4, 1.1],
      [2, rest + 1, 0.6],
    ]);
    wash("#79361b65", -13, rest - 1, 3, 2);
    c.restore();
  }
  // Two short creases where the brows meet.
  function frown(amount: number) {
    if (!amount) return;
    c.save();
    c.globalAlpha = amount;
    wash("#9a5a3870", 0, -19, 9, 8);
    for (const side of [-1, 1])
      ribbon("#8a4a2490", [
        [side * 4.4, -25, 0.3],
        [side * 3.5, -20, 1.3],
        [side * 4.2, -15, 0.3],
      ]);
    c.restore();
  }
  // Tans the skin, and reddens it where the sun lands first.
  function sunburn(amount: number) {
    if (!amount) return;
    c.save();
    c.globalCompositeOperation = "multiply";
    c.globalAlpha = amount;
    c.fillStyle = `rgb(${SUNBURN.map((v) => v * 255).join(" ")})`;
    c.fillRect(-half, -half, half * 2, half * 2);
    for (const side of [-1, 1]) {
      wash("#ff9a8670", side * 33, 18, 27, 17);
      wash("#ffa08c80", side * 70, 98, 16, 22);
    }
    wash("#ffa59248", 0, -34, 50, 19);
    c.restore();
  }
  // The nose burns the most. It goes over the finished nose.
  function burntNose(amount: number) {
    if (!amount) return;
    c.save();
    c.globalCompositeOperation = "multiply";
    c.globalAlpha = amount;
    wash("#ff8f7c78", 0, 14, 17, 17);
    wash("#ff9a8650", 0, 0, 11, 20);
    c.restore();
  }
  // A stripe of sunscreen under each eye, swiped from the nose outwards.
  function sunscreen(amount: number) {
    if (!amount) return;
    c.save();
    for (const side of [-1, 1]) {
      // The two sides are not quite the same length.
      const reach = (30 + side * 1.2) * (0.35 + 0.65 * amount);
      const at = (along: number, weight: number, lift = 0): Stroke[number] => [
        side * (16.5 + reach * along),
        10.5 + 3.2 * Math.sin(Math.PI * along) - 3 * along - lift,
        weight,
      ];
      // Thin layers, each narrower than the last, melt the edge into the skin. A
      // faint warm shade goes first, so the cream still reads on a lit cheek.
      const layers = 7;
      const spread = (
        color: string,
        alpha: number,
        lift: number,
        grow: number,
      ) => {
        for (let i = 0; i < layers; i++) {
          const inner = i / (layers - 1);
          c.globalAlpha = amount * alpha;
          ribbon(
            color,
            [
              at(-0.06 + 0.05 * inner, 4.4, lift),
              at(0.12, 8.8, lift),
              at(0.45, 9.2, lift),
              at(0.8 - 0.04 * inner, 7.8, lift),
              at(1.08 - 0.12 * inner, 3, lift),
            ],
            grow - 0.5 * inner,
          );
        }
      };
      spread("#a8623c", 0.07, -1.3, 1.4);
      spread("#fffdfa", 0.36, 0, 1.22);
      // Skin shows through where the finger lifts off.
      c.globalAlpha = amount;
      wash("#efbd9a70", side * (16.5 + reach * 1.02), 8.2, 8, 5);
      ribbon("#e2bfa24d", [
        at(0.2, 0.2, -1.5),
        at(0.55, 0.9, -1.6),
        at(1, 0.3, -1.2),
      ]);
    }
    c.restore();
  }
  function freckles(amount: number) {
    if (!amount) return;
    let seed = 97;
    const rand = () => {
      seed = (seed * 16807) % 2147483647;
      return seed / 2147483647;
    };
    c.save();
    c.fillStyle = "#a9572f";
    for (let i = 0; i < 90; i++) {
      const side = i % 2 ? 1 : -1;
      const x = side * (6 + rand() ** 0.8 * 42);
      const y = 8 + rand() * 20 + Math.abs(x) * 0.06;
      c.globalAlpha = amount * (0.25 + rand() * 0.55);
      const r = 0.5 + rand() * 0.65;
      c.fillRect(x, y, r * 1.5, r * 1.3);
    }
    c.restore();
  }
  function nose(light: number, amount: number) {
    c.save();
    c.globalAlpha = Math.min(1, amount);
    // Features are drawn as if lit from the left.
    c.scale(light > 0 ? -1.04 : 1.04, 1);
    wash("#5329178b", 1, 27.6, 16, 5.2);
    wash("#7a39169a", -7.1, 24.4, 5, 3);
    wash("#622c16ad", 6, 25.4, 6.6, 3.2);
    wash("#71402878", -0.4, 28, 4, 4);
    wash("#ffd6a8a0", -5, 26.1, 4, 2.3);
    wash("#74391f99", 11.5, 24, 6, 6);
    wash("#ffc490bd", -12.5, 21.5, 3.2, 2.5);
    wash("#ffdeb4a0", -4, 19.6, 4, 2.2);
    // Small dark nostrils, each running out into the crease of its wing.
    ribbon("#b06c4590", [
      [-13, 25.8, 0.8],
      [-15.6, 24.8, 1.1],
      [-16.9, 22.4, 1.2],
      [-16.4, 20.2, 1],
      [-15, 18.6, 0.3],
    ]);
    ribbon("#5a2811", [
      [-9.4, 24.8, 1.3],
      [-11.6, 25.5, 1.2],
      [-13.6, 25.6, 0.9],
      [-15.2, 24.8, 0.3],
    ]);
    fill(
      "#8a4c2a90",
      "M-11.4 24.8 Q-9 22.4 -5.6 23 Q-3 24 -2.8 26.8 L-5.6 26.2 Q-8 25.4 -11.4 25.6Z",
    );
    fill(
      "#170704",
      "M-10.2 24.6 Q-8.4 22.8 -6 23.3 Q-3.8 24.2 -3.2 26.8 Q-5 26.6 -6.4 25.65 Q-8.2 25 -10.2 25.2Z",
    );
    ribbon("#6a381ea0", [
      [8, 24.6, 1.8],
      [11, 25.8, 1.8],
      [14.4, 26.8, 0.6],
    ]);
    fill(
      "#170704",
      "M2.3 26.6 Q2.8 23.7 5.4 23.5 Q8 23.1 9.8 24.7 Q11.8 25.6 13.8 26.2 L13.4 27 Q10.6 26.4 8.6 25.7 Q5.6 25.2 2.3 26.3Z",
    );
    ribbon("#a06a4a80", [
      [14.4, 26, 0.5],
      [15.4, 23.4, 0.9],
      [15, 20.4, 0.7],
      [14.4, 18.4, 0.3],
    ]);
    c.restore();
  }

  function smile(p: Pose, s: Look) {
    c.save();
    c.translate(-1.5, 0.2);
    c.scale(s.mouthWidth * (1 - 0.14 * p.annoyed), 1);
    const lift = p.smile * s.curve;
    const steps = Array.from({ length: 41 }, (_, i) => i / 20 - 1);
    // A shallow notch below the cupid's bow and a longer, flatter right half.
    const part = (x: number) =>
      seam(x, lift) +
      s.mouthUneven *
        (0.28 * Math.exp(-(((x + 21) / 4.8) ** 2)) -
          0.32 * Math.exp(-(((x + 9) / 7) ** 2)) +
          0.49 * Math.exp(-(((x - 3) / 5) ** 2)) +
          0.33 * Math.exp(-(((x - 20) / 6) ** 2)) -
          1.59 * Math.max(0, x / 31) ** 3);
    const edge = (half: number, offset: (t: number) => number) =>
      steps.map((t) => `${t * half} ${part(t * half) + offset(t)}`);
    // Full in the middle, gone at the corners, with a shallow cupid's bow.
    const upper = (t: number) =>
      -(3.64 + 0.74 * t - 0.42 * Math.exp(-((t * 5) ** 2))) *
      (1 - t * t) ** 0.8;
    const lower = (t: number) => (6.05 - 0.9 * t) * (1 - t * t) ** 0.9;
    const shape = (offset: (t: number) => number) =>
      `M${edge(27, offset).join(" L")} L${edge(27, () => 0)
        .reverse()
        .join(" L")}Z`;
    c.globalAlpha = s.lips;
    // The upper lip faces down and sits in shade; the lower one catches light,
    // then drops a soft shadow on the chin.
    const rosy = c.createLinearGradient(-24, 0, 24, 0);
    rosy.addColorStop(0, "#e09e70");
    rosy.addColorStop(0.45, "#ae5d29");
    rosy.addColorStop(1, "#8d461e");
    c.fillStyle = rosy;
    // Fade the top edge into the skin while keeping the seam crisp.
    for (const scale of [1.18, 1, 0.84]) {
      c.globalAlpha = s.lips * 0.54;
      c.fill(new Path2D(shape((t) => upper(t) * scale)));
    }
    c.globalAlpha = s.lips;
    const full = c.createLinearGradient(0, 40, 0, 49.5);
    full.addColorStop(0, "#cc7737dc");
    full.addColorStop(0.55, "#ed985d89");
    full.addColorStop(1, "#d9986e00");
    c.fillStyle = full;
    c.fill(new Path2D(shape(lower)));
    wash("#ffdfb5d3", -5, 45.7, 12, 1.7);
    wash("#af5c3359", 11, 44, 8, 2.3);
    wash("#90553576", -2, 50.2, 9, 1.26);
    // The cheeks fold differently: a long hook that runs down beside the mouth
    // on the lit side, a short tight one with a pale roll across.
    const crease = Math.max(0, Math.min(1, 3.2 * s.dimples * p.smile));
    c.save();
    c.translate(1.9, 0.67 + seam(31, lift) - seam(31, 0.615));
    if (s.light > 0) c.scale(-1, 1);
    c.globalAlpha = crease;
    wash("#b9643278", -37, 30, 9, 6);
    wash("#ae6335b0", -39.5, 33, 6.5, 10);
    wash("#b3633690", -33, 29, 7, 4);
    wash("#d79c74c0", -34, 37, 4.4, 6);
    wash("#fbe4bc68", -40, 42, 5, 9);
    wash("#ffe2b94d", -37, 48, 4, 7);
    wash("#b8805ea0", 32.4, 40, 4, 7);
    wash("#ffd0a1b0", 34, 31.5, 6, 3);
    wash("#87523670", 39, 35, 5, 5);
    wash("#b47c5ca0", 43, 38, 5, 8);
    for (const thick of [1.7, 1.1, 0.6])
      ribbon(
        "#e2ae8848",
        [
          [31, 29, 0.6],
          [35.6, 30.4, 2.4],
          [38.4, 34, 3],
          [38, 40, 3.2],
          [35.8, 45.4, 3],
          [32.6, 49, 0.4],
        ],
        thick,
      );
    c.globalAlpha = crease * Math.min(1, s.smileLines / 0.8);
    const weight = s.smileLines / 0.8;
    const hook = [
      [-29.8, 27.9, 1.2],
      [-32.4, 28.2, 2.1],
      [-35.8, 29.2, 2.2],
      [-38, 31.8, 2.25],
      [-38.6, 35, 1.8],
      [-38.3, 38.6, 1.3],
      [-37.1, 42.2, 0.8],
      [-35.6, 44.8, 0.15],
    ] as const;
    ribbon("#c9783e58", hook, 2.4 * weight);
    ribbon("#b3652e90", hook, 1.8 * weight);
    ribbon("#9a4d18", hook, 1.25 * weight);
    ribbon("#6f3009", hook, 0.75 * weight);
    ribbon("#b27a5870", [
      [31.6, 28.6, 0.5],
      [36, 28.6, 1.2],
      [39.6, 31.6, 1.3],
      [41, 36, 0.4],
    ]);
    const tuck = [
      [29.1, 30.6, 0.7],
      [32.2, 32.1, 1.6],
      [34.6, 34.5, 1.54],
      [35.3, 37.2, 1.4],
      [34.3, 40.1, 0.8],
      [33.1, 41.8, 0.15],
    ] as const;
    ribbon("#96562f70", tuck, 2.2 * weight);
    ribbon("#7a3f1ca0", tuck, 1.45 * weight);
    ribbon("#4e2009", tuck, 0.9 * weight);
    c.restore();
    c.globalAlpha = 1;
    // Closed lips: a soft warm band, dark only where the corners tuck in.
    const swell = (t: number) =>
      (0.79 + 1.66 * t ** 6 + 0.17 * t + 0.11 * Math.cos(9 * t + 0.6)) *
      (1 - t ** 18);
    const band = (above: number, below: number) =>
      `M${edge(31.5, (t) => -above * swell(t)).join(" L")} L${edge(
        31.5,
        (t) => below * swell(t),
      )
        .reverse()
        .join(" L")}Z`;
    fill("#ac552474", band(1.5, 1.5));
    const parting = c.createLinearGradient(-31.5, 0, 31.5, 0);
    for (const [at, tone] of [
      [0, "#2c0d05"],
      [0.12, "#3a1407"],
      [0.22, "#60290e"],
      [0.5, "#6d2f10"],
      [0.74, "#502409"],
      [0.88, "#3a1407"],
      [1, "#2c0d05"],
    ] as const)
      parting.addColorStop(at, tone);
    c.fillStyle = parting;
    c.fill(new Path2D(band(0.49, 1.1)));
    // A small, angled pinch at the higher corner.
    const corner = part(-30);
    c.globalAlpha = Math.max(0, Math.min(1, p.smile * 1.2));
    ribbon("#230b05ed", [
      [-31.6, corner - 1.3, 0.5],
      [-30, corner, 1.5],
      [-26, part(-26) + 0.35, 0.6],
    ]);
    c.restore();
  }
  // Loose strokes over the whole face, following its forms. Painted once.
  const strokes = makeCanvas();
  strokes.width = strokes.height = canvas.width;
  const brush = strokes.getContext("2d");
  if (brush) {
    brush.scale(density, density);
    brush.translate(half, half);
    let seed = 331;
    const rand = () => {
      seed = (seed * 16807) % 2147483647;
      return seed / 2147483647;
    };
    const tones = ["#d4824e", "#c9764a", "#ffe3bc", "#e39a66", "#d99463"];
    for (let i = 0; i < 340; i++) {
      const x = (rand() - 0.5) * 118,
        y = rand() * 146 - 78;
      if (y > 60 && Math.abs(x) > 42) continue;
      brush.save();
      brush.translate(x, y);
      // Upright by the nose, leaning along the cheeks, level on the brow.
      brush.rotate(
        y < -30 ? 1.3 + rand() * 0.5 : -x * 0.012 + (rand() - 0.5) * 0.5,
      );
      brush.globalAlpha = 0.04 + rand() * 0.08;
      brush.fillStyle = tones[Math.floor(rand() * tones.length)] ?? "";
      const w = 2 + rand() * 3.6,
        h = 5 + rand() * 12;
      brush.beginPath();
      brush.moveTo(-w / 2, -h / 2);
      brush.lineTo(w / 2, -h / 2 + 1);
      brush.lineTo(w / 2 - 0.6, h / 2);
      brush.lineTo(-w / 2 + 0.3, h / 2 - 1.4);
      brush.fill();
      brush.restore();
    }
  }
  // The planes of a lit face, broad to small. They are laid down on a tiny
  // canvas, so scaling it up melts their edges together.
  const soft = makeCanvas();
  soft.width = soft.height = 80;
  const plane = soft.getContext("2d");
  // Smaller forms keep a crisper edge, so they get a finer canvas on top.
  const near = makeCanvas();
  near.width = near.height = 200;
  const form = near.getContext("2d");
  let laid = "";
  function planes(s: Look) {
    const key = [
      s.shadeColor,
      s.split,
      s.light > 0,
      s.definition,
      s.planes,
      s.bridge,
      s.noseShade,
    ].join();
    if (!plane || !form || key === laid) return;
    laid = key;
    const shade = channels(s.shadeColor);
    // Shade keeps its place in the painting when its colour is changed.
    const dim = (hex: string) =>
      `rgb(${channels(hex).map((v, i) => Math.min(255, (v * (shade[i] ?? 0)) / ([196, 143, 112][i] ?? 1)))})`;
    const lay = (tone: string, path: string, alpha = 1) => {
      plane.globalAlpha = alpha * Math.min(1, s.planes);
      plane.fillStyle = tone;
      plane.fill(new Path2D(path));
    };
    plane.setTransform(1, 0, 0, 1, 0, 0);
    plane.globalAlpha = 1;
    plane.fillStyle = "#f8cda2";
    plane.fillRect(0, 0, 80, 80);
    plane.setTransform((s.light > 0 ? -80 : 80) / 256, 0, 0, 80 / 256, 40, 40);
    // Lit side: brow, cheek, the pouch by the mouth, and the ball of the chin.
    lay("#f5c79c", "M-46 -80 L10 -80 L8 -56 L-46 -52Z");
    lay("#fbe1b9", "M-60 -52 L-6 -52 L-8 -41 L-60 -40Z", 0.7);
    lay("#fbe8c1", "M-36 -45 L-10 -46 L-8 -34 L-20 -29 L-40 -31Z");
    lay("#fbdfb6", "M-14 -46 L2 -46 L2 -36 L-14 -34Z", 0.7);

    lay("#fbe6bf", "M-44 9 L-33 9 L-32 19 L-42 20Z", 0.85);
    lay("#fbe2b9", "M-27 8 L-12 -4 L-12 18 L-17 34 L-29 34Z", 0.9);
    lay("#fbe4bb", "M-26 27 L-8 30 L-8 37 L-26 36Z");
    lay("#f9d5a9", "M-34 40 L-10 44 L-12 49 L-30 50Z");
    lay("#efb689", "M-47 49 L-30 54 L-26 74 L-40 70Z");
    lay("#df9d78", "M-16 45 L6 46 L10 60 L-10 60Z");
    lay("#ffe3bb", "M-26 58 L-9 58 L-9 71 L-22 72 L-26 70Z");
    // Far side, in one even tone from the nose down. It starts in steps, so the
    // turn of the chin stays round.
    const far = Math.min(1, s.split * 1.25);
    lay(dim("#d99d78"), "M-4 48 L18 44 L18 88 L4 88 L4 72 L-1 60Z", far * 0.85);
    lay(
      dim("#cf9775"),
      "M14 -26 L9 -21 L6 -8 L6 14 L7 27 L8 38 L8 48 L15 60 L14 74 L18 92 L80 92 L80 -70 L46 -70 L42 -40 L34 -27Z",
      far * 0.86,
    );
    lay(
      dim("#e2a982"),
      "M4 -80 L10 -56 L34 -52 L38 -38 L48 -38 L48 -80Z",
      far * 0.75,
    );
    lay("#f4c197", "M5 -54 L40 -50 L42 -30 L10 -24 L3 -30Z", 0.8);
    lay("#f9d6ab", "M5 -37 L31 -36 L26 -30 L8 -25Z", 0.63);
    lay(dim("#c4906f"), "M44 -66 L62 -66 L60 -19 L49 -28Z", far * 0.74);
    lay("#f1ba91", "M19 6 L41 5 L43 24 L34 30 L21 22Z", 0.95);
    lay("#e6ae87", "M22 -1 L44 0 L44 6 L22 6Z", 0.7);
    lay(dim("#dba57f"), "M36 24 L46 22 L47 50 L42 52Z", far * 0.6);
    lay(dim("#bd886a"), "M17 47 L50 42 L44 64 L18 76Z", far * 0.34);

    // The chin turns under the lips, with a narrow warm reflection below.
    lay(dim("#cc906d"), "M-31 46 L-12 49 L9 49 L16 57 L-14 56Z", 0.54);
    lay("#edb488", "M-9 57 L-6 54 L13 59 L15 74 L-1 80 L-9 75Z", 0.49);
    lay(dim("#c38a6a"), "M-29 74 L-12 79 L15 80 L31 73 L14 91 L-23 86Z", 0.68);
    lay("#ffeaca", "M-44 8 L-30 7 L-24 17 L-37 24 L-46 19Z", 0.68);
    lay("#ffdfb7", "M-37 36 L-25 43 L-13 46 L-28 54 L-34 49Z", 0.58);
    lay(dim("#ce9473"), "M10 2 L20 6 L25 24 L20 29 L12 24Z", far * 0.64);
    // Hollows of both cheeks, once the face is carved deeper than usual.
    const carved = Math.max(0, s.definition - 0.15);
    lay(dim("#a87050"), "M-54 26 L-40 38 L-30 60 L-46 62Z", carved * 0.7);
    lay(dim("#a87050"), "M54 26 L40 38 L30 60 L46 62Z", carved * 0.7);

    // The nose: a strip of light with a hard edge, the shaded side in two
    // steps, and an underside that wraps around both nostrils.
    form.setTransform(1, 0, 0, 1, 0, 0);
    form.clearRect(0, 0, 200, 200);
    form.setTransform(
      (s.light > 0 ? -200 : 200) / 256,
      0,
      0,
      200 / 256,
      100,
      100,
    );
    const shape = (tone: string, path: string, alpha = 1) => {
      form.globalAlpha = Math.min(1, s.noseShade * alpha);
      form.fillStyle = tone;
      form.fill(new Path2D(path));
    };
    shape("#f5bd95", "M-11 -4 L-7 -6 L-7 3 L-10 8 L-12 5Z", 0.75);
    shape("#f3b78e", "M-10 11 L-7 11 L-7 15 L-10 15Z", 0.6);
    shape("#f3b48a", "M-15 15 L-11 14 L-9 19 L-14 20Z", 0.85);
    shape(
      dim("#dda47c"),
      "M3.3 -22 L11 -24 L7.4 -11 L7.4 17 L1.8 17.6Z",
      far * 0.78,
    );
    shape(dim("#c18a68"), "M10 -22 L15 -19 L11 2 L15 16 L15 20 L9 18Z", far);
    shape(
      "#fbe9c2",
      "M-3 -15 L1.4 -15 L1.6 2 L0 7 L-2.4 10 L-2 17 L-8 18 L-8 13 L-4.4 6 L-3.4 -4Z",
      s.bridge,
    );
    shape("#f4bf95", "M-2.4 9 L1.4 7 L1.8 17 L-2 17Z");
    shape(
      "#c98a60",
      "M-16.4 20 L-14.4 21.4 L-9 20 L-5 18.2 L4 18 L9 20 L11.4 23 L10 26 L3 27 L-3 27 L-9 26.4 L-13 26 L-16.4 24.6Z",
    );
    shape(
      "#b4734a",
      "M-4.6 18.8 L4 18.6 L8.6 20.6 L10.4 23.6 L3 24 L2.4 27 L-3.4 27 L-4.6 23Z",
      0.9,
    );
    shape(
      "#c07848",
      "M-16.8 21.6 L-12 22 L-9.4 23.4 L-12 25.6 L-16 24.8Z",
      0.8,
    );
    shape(
      "#a8643f",
      "M-4.4 22.4 L3 22 L9.6 22.6 L10.4 24.6 L2.6 25 L-3 25Z",
      0.75,
    );
    shape("#a26549", "M-3.4 25 L2.6 25 L2.2 29.4 L-2.8 29.6Z");
    shape("#ffeccb", "M-14.4 19.4 L-12.4 19.6 L-12.8 21 L-14.4 20.8Z");
    shape(dim("#d29c79"), "M10.6 19 L14.6 19 L14.8 25 L12 25Z", 0.9);
    shape("#b27b58", "M-7 29 L7 28.6 L7 32 L2 33 L-5 32Z", 0.62);
    // Inner corners of the eyes.
    shape("#d29a72", "M-23 -20 L-9 -21 L-8.6 -10 L-13 -11Z", 0.45);
  }
  // Let neighbouring brush marks bleed together without a canvas filter.
  // Keep some of the fine layer for the pupils, lip seam and lashes.
  const paper = makeCanvas();
  paper.width = paper.height = half * 2;
  const ink = paper.getContext("2d");
  // Eye width follows the turn. Hair and shoulder motion reuse the paint.
  let previous = "";
  let sample: ((x: number, y: number) => number) | undefined;
  return (p: Pose, s: Look) => {
    const key = [
      p.yaw,
      p.smile,
      p.blink,
      p.wink,
      p.doze,
      p.annoyed,
      p.wet,
      p.gazeX,
      p.gazeY,
      ...Object.values(s),
    ].join();
    if (sample && previous === key) return sample;
    c.clearRect(-half, -half, half * 2, half * 2);
    planes(s);
    c.drawImage(soft, -half, -half, half * 2, half * 2);
    c.drawImage(near, -half, -half, half * 2, half * 2);
    c.globalAlpha = Math.min(1, s.brushwork);
    c.drawImage(strokes, -half, -half, half * 2, half * 2);
    // A light wash of warmth beneath the moving fringe.
    c.globalAlpha = 0.55;
    wash("#d18b5db0", -11, -49, 29, 9);
    wash("#d58d615a", -42, -49, 17, 12);
    wash("#96543372", 9, -48, 12, 11);
    wash("#95542f67", -3, -45, 12, 7);
    wash("#713f28ac", 26, -60, 22, 10);
    wash("#9a5a3890", 43, -49, 11, 14);
    c.globalAlpha = 1;
    // Roots under the hair, so a gap between tufts never shows bare skin.
    const roots = c.createLinearGradient(0, -74, 0, -64);
    roots.addColorStop(0, s.hairColor);
    roots.addColorStop(1, `${s.hairColor}00`);
    c.fillStyle = roots;
    c.fillRect(-half, -half, half * 2, half - 64);
    // Store each ear below the jaw in the same texture, clear of the face UVs.
    for (const side of [-1, 1]) {
      c.save();
      c.translate(0, 81);
      c.scale(side, 1);
      // Drawn where they show, the mesh sits one unit further out.
      c.translate(1, 0);
      if (side * s.light > 0) {
        fill("#fcdfb5", "M44 48 V-10 H88 V48Z");
        fill("#f9c69c", "M80 14 L77 12 L74 20 L68 31 L60 40 L70 40 L78 24Z");
        fill(
          "#f5ba90",
          "M77 3 L72 3 L62 12 L62 26 L66 32 L70 29 L74 20 L77 12Z",
        );
        fill(
          "#a9561f",
          "M77.2 2 L71.4 2 L70.6 4 L66 8 L62 11.4 L60.4 13.4 L61.4 16 L63.4 14 L66 11 L70 7.4 L71.8 6.6 L72.6 10 L72.2 14.4 L71 16 L71.2 20.4 L73.4 20.4 L75 15 L76.8 13Z",
        );
        fill("#7b390f", "M77 2.4 L73 2.4 L74.4 7 L75 13 L76.6 12.4Z");
        ribbon("#5f280a", [
          [71.4, 3, 0.8],
          [68, 6.4, 1.1],
          [64, 10, 1.4],
          [61.4, 13.4, 2.6],
          [60.6, 16, 0.8],
        ]);
        fill(
          "#bb6430",
          "M65.4 12.4 L62.6 14.4 L62.6 21.6 L60 25 L61.6 26.8 L66 26 L66.4 28.6 L67.8 23 L68.2 15Z",
        );
        fill("#964812", "M62.8 21.6 L60 25 L61.4 26.8 L65.4 26 L64.6 23Z");
        fill("#fce3ba", "M62.4 15.6 L60.4 16.4 L60.8 23.6 L62.4 22Z");
        fill("#fbdeb2", "M65.4 27.2 L60.4 27.4 L58.8 30 L61 33.4 L65.4 32Z");
        fill("#b26a37", "M58.8 21.8 L54 21.8 L54 34 L57.8 33.4 L59.2 29Z");
        fill("#5f280a", "M58.6 30.4 L56 30.8 L56 33.4 L58.4 33Z");
        fill("#f2b186", "M65.4 33.6 L56 34 L55 41 L63 39.4Z");
        wash("#c0703cc0", 56, 41, 8, 3.4);
      } else {
        fill("#e3aa82", "M44 48 V-10 H88 V48Z");
        fill("#d08558", "M78.6 3 L72 4 L62 14 L61 34 L68 30 L74.4 20 L78 14Z");
        fill(
          "#c9764a",
          "M72.6 7.6 L66 13.4 L70.8 15 L70.6 20 L74 17 L74.6 9.6Z",
        );
        fill(
          "#8f4a16",
          "M78.8 1.8 L74 2.8 L70 6 L66 9.2 L62.6 12.4 L61.2 15.4 L62 17.4 L64.6 15.6 L66 13 L69 10 L72.4 7.8 L74.4 9 L74.8 13 L73.6 18 L75.4 17.8 L77.6 15.6 L78.8 10Z",
        );
        fill("#6a310b", "M78.4 2.2 L75 3 L76.4 8 L76.6 15.4 L78.4 10Z");
        ribbon("#5f280a", [
          [73, 3.6, 0.7],
          [69, 7, 1],
          [65, 10.6, 1.4],
          [62.2, 14.4, 2.2],
          [61.6, 17.4, 0.6],
        ]);
        fill(
          "#98511c",
          "M70.8 14.8 L65.4 14.4 L64.8 18 L64.6 22 L62 24 L62.4 28 L61 32.6 L62.8 32 L66.4 29 L69.4 26 L70.8 20Z",
        );
        fill("#b8622e", "M70 17 L66.6 18.4 L66.4 22.6 L69.4 23.4Z");
        fill(
          "#6f360f",
          "M64.8 21.6 L62 23.8 L62.4 28.6 L65.4 27.4 L66.4 23.4Z",
        );
        fill("#d8a380", "M64.2 16.8 L61 18 L61.6 23.6 L64.4 22Z");
        fill("#dc9a6e", "M70 31 L61.4 33 L57 34 L56 41 L64 40.4 L69 36Z");
        wash("#a5602fc0", 57, 41.6, 9, 3.4);
        ribbon("#8a4a18", [
          [61, 12, 1.4],
          [60, 18, 1.6],
          [58.6, 25, 1.6],
          [57, 32, 1.6],
          [56, 42, 1.8],
        ]);
      }
      wash("#68270660", 66, 16, 4, 8);
      ribbon(side * s.light > 0 ? "#ffdaacbd" : "#cd8454aa", [
        [74, 15, 0.5],
        [70, 18, 1.6],
        [69, 23, 1.8],
        [66, 27, 0.6],
      ]);
      ribbon("#75351799", [
        [69, 8, 0.3],
        [70, 12, 1.6],
        [68, 14, 0.9],
      ]);
      wash("#ffce98dd", 72, 28, 5, 5);
      wash("#ffdcad99", 66, 26, 4, 3);
      wash("#ffc58f88", 73, 8, 2, 5);
      c.restore();
    }
    c.save();
    c.globalAlpha = Math.min(1, s.blush);
    for (const side of [-1, 1]) wash("#e8705f8c", side * 35, 20, 23, 15);
    c.restore();
    freckles(s.freckles);
    sunburn(p.wet);
    eye(-1, p, s);
    eye(1, p, s);
    sunscreen(p.wet);
    frown(p.annoyed);
    nose(s.light, s.noseShade);
    burntNose(p.wet);
    smile(p, s);
    if (ink && s.pixels) {
      ink.clearRect(0, 0, paper.width, paper.height);
      ink.imageSmoothingQuality = "high";
      ink.drawImage(canvas, 0, 0, paper.width, paper.height);
      c.save();
      c.globalAlpha = Math.min(0.85, s.pixels * 0.68);
      c.drawImage(paper, -half, -half, half * 2, half * 2);
      c.restore();
    }
    const data = new Uint32Array(
      c.getImageData(0, 0, canvas.width, canvas.height).data.buffer,
    );
    previous = key;
    sample = (x: number, y: number) =>
      data[
        Math.round((y + half) * density) * canvas.width +
          Math.round((x + half) * density)
      ] ?? 0;
    return sample;
  };
}
