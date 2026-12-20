import type { Appearance, Pose } from "./model";

// Paint in face coordinates. The rasterizer interpolates these coordinates
// across the sculpt, so the features follow the surface when the head turns.
export function portrait() {
  const canvas = document.createElement("canvas");
  const density = 2,
    half = 128;
  canvas.width = canvas.height = 2 * half * density;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) throw new Error("Canvas unavailable");
  const c = ctx;
  c.scale(density, density);
  c.translate(half, half);
  function fill(color: string, path: string) {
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
    g.addColorStop(1, color.slice(0, 7) + "00");
    c.fillStyle = g;
    c.fillRect(-1, -1, 2, 2);
    c.restore();
  }
  function eye(side: number, p: Pose, s: Appearance) {
    c.save();
    c.translate(side * s.spacing, -6 + side * 0.68);
    c.scale(side * s.eyeSize, 1);
    const open = (1 - p.blink) * s.openness * (side < 0 ? 0.98 : 0.92);
    const lift = 0.45 * p.smile;
    wash("#6f361dc9", 0, -5, 27, 15);
    fill("#6e331c45", "M-21 -8 Q-9 -23 13 -12 L21 -1 Q-1 -14 -18 1Z");
    wash("#fff0cfaa", 0, -6, 17, 7);
    c.save();
    c.translate(0, -16 - s.browHeight + lift);
    c.scale(1, s.browWeight);
    fill("#6636194d", "M-20 5 L-17 -2 Q3 -10 17 1 L21 9 Q6 -1 -20 5");
    fill(
      side < 0 ? "#aa602b" : "#8d4a21",
      "M-19 4 L-17 0 Q-11 -4 -2 -4 Q13 -4 21 6 Q10 -1 -3 1 L-15 4Z"
    );
    line("#ffbc6959", 1.1, "M-16 0 Q0 -7 15 3");
    c.restore();
    const base = 1 - lift;
    const upper = `M-15.5 ${base + 0.8} C-9 ${base - 8 * open} 2 ${
      base - 7.9 * open
    } 16 ${base + 2.1}`;
    const rim = upper + ` Q0 ${base - 0.52 * open} -16 ${base + 1.5}Z`;
    c.save();
    c.globalAlpha = 1 - p.blink;
    line(
      "#73381ec5",
      1.15,
      `M-17 1 C-12 ${-9 * open - 5.5} 2 ${-10 * open - 4.6} 16 ${
        base - 1
      } Q19 1 21 -1`
    );
    line("#fbd7ab80", 1.4, `M-15 1 Q-3 ${-13.4 * open - 2.5} 14 0`);
    c.restore();
    wash("#894529c9", 3, 5, 17, 5);
    fill("#ffdeb899", "M-14 2 Q-2 -.3 14 3 Q8 6 -14 2");
    line("#71391c50", 0.8, "M-11 6 Q1 4 12 7");
    if (open > 0.12) {
      c.save();
      c.clip(new Path2D(rim));
      const white = c.createLinearGradient(-16, 0, 16, 0);
      white.addColorStop(0, "#87563e");
      white.addColorStop(0.25, side < 0 ? "#e5c9a8" : "#ceb197");
      white.addColorStop(0.66, side < 0 ? "#f2dbbe" : "#d2b396");
      white.addColorStop(1, "#8e5f44");
      c.fillStyle = white;
      c.fillRect(-18, -13, 36, 23);
      c.translate(-0.3 + side * p.gazeX * 5, -0.7 + p.gazeY * 2.6);
      for (const [r, tone] of [
        [5.8, "#293735"],
        [4.95, "#53717a"],
        [2.85, "#101517"],
      ] as const) {
        c.beginPath();
        c.arc(0, 0, r, 0, Math.PI * 2);
        c.fillStyle = tone;
        c.fill();
      }
      c.fillStyle = "#ffffffb0";
      c.fillRect(-side * 2.5, -1.8, 1.1, 1.1);
      c.restore();
      c.save();
      c.clip(new Path2D(rim));
      line("#451e0e5c", 4, upper);
      c.restore();
    }
    line("#361a10", 1.78, upper);
    line("#4a2513bb", 1, "M13 2 Q17 3 18 0");
    c.restore();
  }
  function nose(s: Appearance) {
    c.save();
    c.translate(-1, 1.2);
    c.scale(0.85 + 0.15 * s.nose, 1);
    wash("#70351bad", 4, 24, 15, 8);
    wash("#fff2d596", -5, 12, 8, 13);
    fill("#79442731", "M1 -17 Q6 -21 10 -20 Q2 -5 7 12 L12 22 L4 21 L2 12Z");
    fill("#fff4d681", "M-3 -15 L0 -19 L0 13 Q-4 14 -8 22 L-11 19 L-4 10Z");
    fill(
      "#8c482e78",
      "M-16 22 Q-12 18 -6 19 L0 17 L12 21 L16 27 L8 26 L1 30 L-5 27 L-13 27Z"
    );
    fill(
      "#ffe0bb",
      "M-15 23 Q-15 19 -10 18 L-5 16 L0 17 L4 20 L-5 20 L-10 22Z"
    );
    fill("#be8259", "M-12 23 Q-5 16 3 19 Q11 18 14 24 L5 24 L-2 27Z");
    wash("#f4b385ae", -4, 19, 8, 4);
    wash("#532a1699", 1, 25, 12, 5);
    fill(
      "#69311c",
      "M-12 25 Q-8 20 -3 26 L-3 27 L-8 25Z M3 27 Q6 22 13 27 L8 26Z"
    );
    line("#321b0f", 1.4, "M-11 25 Q-7 22 -4 26 M4 26 Q7 24 12 26");
    line("#6a351eab", 0.95, "M-15 21 Q-16 24 -12 26 M14 21 Q16 25 12 26");
    c.restore();
  }
  function smile(p: Pose, s: Appearance) {
    c.save();
    c.translate(-1.2, 40.2);
    c.scale(s.mouthWidth, 1);
    const h = p.smile * 5.0;
    wash("#91472385", 0, 4, 22, 6);
    fill("#f8c298", "M-24 -1 Q-11 -4 0 -2 L19 1 Q16 6 1 5 Q-12 4 -24 -1");
    fill("#ad5c37a6", "M-22 -2 L-7 -2 L-2 -2 L2 -2 L23 1 L12 3Z");
    for (const side of [-1, 1]) {
      c.save();
      c.scale(side, 1);
      c.translate(0, side * 1.6 - h + 2.4);
      c.globalAlpha = Math.min(
        1,
        s.dimples * p.smile * (side < 0 ? 1.4 : 1.08)
      );
      wash(side < 0 ? "#692b13c0" : "#692b1373", 33, -5, 8, 11);
      wash("#ffffff60", 38, 2, 5, 12);
      line("#fff1ce99", 0.55, "M29 -12 Q41 -9 36 6");
      line("#8c49298c", 1.65, "M28 -10 Q38 -8 34 3");
      line("#57230f", 1.07, "M28 -9 Q36 -8 34 1");
      c.restore();
    }
    const left = `M-31 ${-h - 1.8} Q-26 -1.25 -20 -1.1`;
    const right = `Q26 2.6 30 ${1.3 - h}`;
    const path = left + ` C-8 -1.2 7 2.25 20 1.6 ` + right;
    line("#90461b66", 3.1, path);
    line("#693214b8", 1.05, path);
    line("#35160bee", 1.62, left + " M20 1.6 " + right);
    c.restore();
  }
  return (p: Pose, s: Appearance) => {
    c.clearRect(-half, -half, half * 2, half * 2);
    const base = c.createLinearGradient(-61, 0, 61, 0);
    for (const [x, tone] of [
      [0, "#cf916b"],
      [0.12, "#ffd8b4"],
      [0.37, "#ffd2a9"],
      [0.52, "#efbc99"],
      [0.66, "#daa987"],
      [0.83, "#dfb18e"],
      [1, "#a46a50"],
    ] as const)
      base.addColorStop(x, tone);
    c.fillStyle = base;
    c.fillRect(-64, -90, 128, 180);
    fill("#99604733", "M4 -54 L33 -71 L56 -43 L59 -2 L48 -16 L43 -44 L12 -41Z");
    fill("#fff7dd59", "M-59 -13 L-48 -46 L-23 -53 L-4 -36 L-18 -23 L-43 -23Z");
    fill(
      "#ffefd254",
      "M-56 -4 L-44 19 L-52 30 L-39 55 L-23 67 L-24 80 L-55 64Z"
    );
    fill("#8149362e", "M56 5 L39 22 L44 46 L27 65 L15 84 L57 63Z");
    wash("#fff4d4c0", -34, 11, 21, 11);
    wash("#ce765677", -35, 23, 22, 11);
    wash("#ffc19b80", 34, 13, 19, 11);
    wash("#fff6d7ad", -14, 69, 15, 13);
    fill("#fff6d455", "M-20 62 L-11 60 L-9 73 L-19 75Z");
    wash("#86422388", 12, -48, 28, 17);
    wash("#95482592", -6, -44, 17, 7);
    wash("#9f523481", -39, -50, 15, 11);
    wash("#b766375c", -33, -45, 16, 9);
    wash("#d47a525c", -36, 21, 22, 9);
    wash("#ffc19968", 12, 45, 21, 14);
    // Store each ear below the jaw in the same texture, clear of the face UVs.
    for (const side of [-1, 1]) {
      c.save();
      c.translate(0, 81);
      c.scale(side, 1);
      fill(side < 0 ? "#ffd9b2" : "#cc9069", "M48 46 L48 -5 H84 V46Z");
      fill(
        side < 0 ? "#b36337" : "#804323",
        "M58 13 Q67 0 74 4 Q78 6 74 19 L67 32 L59 37Z"
      );
      fill(
        side < 0 ? "#de8d58" : "#b56840",
        "M61 14 Q73 4 75 9 Q76 15 69 27 L63 32 L61 26Z"
      );
      fill("#723619", "M59 21 Q64 12 68 18 L67 23 L64 22 L63 30 L58 30Z");
      fill(
        side < 0 ? "#ffdda9" : "#ecad81",
        "M59 23 Q60 12 67 12 L73 9 Q71 12 68 14 L69 19 L66 16 Q62 17 62 23Z"
      );
      fill("#f5b783", "M59 25 L62 23 L64 28 L61 31 L62 35 L58 34Z");
      line("#743319bc", 1.55, "M61 11 Q69 1 74 5 L75 10");
      wash("#ffedcaeb", 62, 36, 5, 5);
      wash("#ffcc8f95", 73, 22, 4, 9);
      line("#ffe3b8a8", 1.4, "M60 11 Q70 -2 76 5");
      c.restore();
    }
    eye(-1, p, s);
    eye(1, p, s);
    nose(s);
    smile(p, s);
    const data = new Uint32Array(
      c.getImageData(0, 0, canvas.width, canvas.height).data.buffer
    );
    return (x: number, y: number) =>
      data[
        Math.round((y + half) * density) * canvas.width +
          Math.round((x + half) * density)
      ] ?? 0;
  };
}

// Layer highlights over darker roots, following the part rather than a uniform grid.
export function hairBrush() {
  const canvas = document.createElement("canvas");
  canvas.width = 84;
  canvas.height = 70;
  const c = canvas.getContext("2d", { willReadFrequently: true });
  if (!c) throw new Error("Canvas unavailable");
  c.translate(42, 60);
  c.scale(0.5, 0.5);
  let seed = 371;
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  c.fillStyle = "#555";
  c.fillRect(-84, -120, 168, 140);
  for (const side of [-1, 1]) {
    for (let row = 0; row < 25; row++) {
      const y = 16 - row * 5;
      const split = 26 + Math.min(0, y + 65) * 0.6;
      for (let j = 0; j < 19; j++) {
        const x = split + side * (j * 6 + rand() * 7);
        if (Math.abs(x) > 81 || (y > -34 && Math.abs(x) < 50)) continue;
        const slope = Math.min(1, Math.abs(x) / 90 + Math.max(0, y + 85) / 53);
        const reach = (1.1 - slope) * 17 + 2 + rand() * 6;
        const rise = slope * 16 + rand() * 4;
        const offset = rand() * 8;
        const value = 15 + rand() * 106;
        for (let k = 0; k < 3; k++) {
          const length = k === 0 ? 1 : 0.32 + rand() * 0.4;
          const v = Math.min(255, value + (k === 0 ? 0 : k === 1 ? 114 : 155));
          c.strokeStyle = `rgb(${v},${v},${v})`;
          c.lineWidth = k === 0 ? 7 : k === 1 ? 4 : 2.3;
          c.beginPath();
          c.moveTo(x, y + offset - k);
          c.quadraticCurveTo(
            x - side * reach * length * 0.4,
            y + offset - k - rise * length * 0.8,
            x - side * reach * length,
            y + offset - k - rise * length
          );
          c.stroke();
        }
      }
    }
  }
  // Longer locks follow the sweep across the crown, with short breaks in the highlights.
  const sweep = [
    "M58 -49 Q43 -70 25 -65 Q12 -60 -1 -42",
    "M63 -45 Q51 -71 32 -70 Q11 -72 -14 -45",
    "M54 -66 Q27 -87 5 -69 L-21 -47",
    "M51 -76 Q27 -91 1 -82 Q-15 -76 -27 -53",
    "M33 -84 Q10 -94 -14 -82 Q-22 -70 -39 -48",
    "M22 -87 Q-19 -106 -47 -60 L-56 -35",
    "M2 -90 Q-30 -102 -62 -61",
    "M-4 -94 Q-24 -104 -56 -82",
    "M44 -79 Q30 -100 -5 -95 L-39 -103",
    "M34 -92 Q16 -105 -9 -101",
    "M15 -105 L-2 -108",
    "M47 -80 Q12 -94 -12 -85",
    "M27 -89 Q4 -95 -36 -90",
    "M24 -96 Q-7 -104 -28 -97",
    "M-12 -86 Q-28 -80 -44 -54",
    "M-32 -80 Q-52 -68 -60 -43",
    "M-27 -85 Q-43 -85 -52 -69",
    "M40 -74 Q21 -86 10 -81 L-12 -76",
    "M7 -77 Q-4 -75 -9 -65 L-20 -57",
    "M36 -62 Q21 -69 12 -53",
    "M-2 -83 Q-21 -77 -24 -70",
    "M0 -89 Q-22 -93 -28 -84",
    "M13 -99 L-8 -101",
    "M29 -94 L12 -96",
    "M-45 -70 Q-56 -61 -59 -49",
  ];
  for (const path of sweep) {
    const strand = new Path2D(path);
    for (const [dy, width, shade] of [
      [2, 6, "#484848"],
      [0, 4, "#929292"],
      [-1, 3, "#ededed"],
    ] as const) {
      c.save();
      c.translate(0, dy + rand() * 1.6);
      c.lineWidth = width * (0.8 + rand() * 0.55);
      c.strokeStyle = shade;
      if (dy !== 2) {
        c.lineDashOffset = rand() * 17;
        c.setLineDash([
          3 + rand() * 8,
          2 + rand() * 6,
          3 + rand() * 4,
          2 + rand() * 3,
        ]);
      }
      c.stroke(strand);
      c.restore();
    }
  }
  const pixels = c.getImageData(0, 0, 84, 70).data;
  return (x: number, y: number) =>
    (pixels[4 * ((60 + Math.floor(y / 2)) * 84 + 42 + Math.floor(x / 2))] ??
      115) / 255;
}
