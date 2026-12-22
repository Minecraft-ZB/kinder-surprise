import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');
const OUTPUT_PATH = path.join(ROOT_DIR, 'src', 'card', 'cover.png');

export const COVER_WIDTH = 600;
export const COVER_HEIGHT = 800;

const PNG_SIGNATURE = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);

// Deterministic CRC32 lookup table (IEEE 802.3)
const CRC_TABLE = new Uint32Array(256);
for (let n = 0; n < 256; n += 1) {
  let c = n;
  for (let k = 0; k < 8; k += 1) {
    c = (c & 1) !== 0 ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
  }
  CRC_TABLE[n] = c >>> 0;
}

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i += 1) {
    c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function createPngChunk(type, data) {
  const typeBuf = Buffer.from(type, 'ascii');
  const lenBuf = Buffer.alloc(4);
  lenBuf.writeUInt32BE(data.length, 0);
  const crcInput = Buffer.concat([typeBuf, data]);
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(crcInput), 0);
  return Buffer.concat([lenBuf, typeBuf, data, crcBuf]);
}

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

function mix(a, b, t) {
  return a + (b - a) * t;
}

function smoothstep(edge0, edge1, x) {
  const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

// Deterministic PRNG (Mulberry32) so repeated runs generate identical cover bytes
function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function blendPixel(buf, x, y, r, g, b, alpha) {
  if (x < 0 || x >= COVER_WIDTH || y < 0 || y >= COVER_HEIGHT || alpha <= 0) return;
  const a = alpha > 1 ? 1 : alpha;
  const idx = (y * COVER_WIDTH + x) * 3;
  buf[idx] = Math.round(buf[idx] * (1 - a) + r * a);
  buf[idx + 1] = Math.round(buf[idx + 1] * (1 - a) + g * a);
  buf[idx + 2] = Math.round(buf[idx + 2] * (1 - a) + b * a);
}

function addPixel(buf, x, y, r, g, b, alpha) {
  if (x < 0 || x >= COVER_WIDTH || y < 0 || y >= COVER_HEIGHT || alpha <= 0) return;
  const idx = (y * COVER_WIDTH + x) * 3;
  buf[idx] = Math.min(255, Math.round(buf[idx] + r * alpha));
  buf[idx + 1] = Math.min(255, Math.round(buf[idx + 1] + g * alpha));
  buf[idx + 2] = Math.min(255, Math.round(buf[idx + 2] + b * alpha));
}

function drawCircleAA(buf, cx, cy, radius, r, g, b, alpha, additive = false) {
  const minX = Math.max(0, Math.floor(cx - radius - 2));
  const maxX = Math.min(COVER_WIDTH - 1, Math.ceil(cx + radius + 2));
  const minY = Math.max(0, Math.floor(cy - radius - 2));
  const maxY = Math.min(COVER_HEIGHT - 1, Math.ceil(cy + radius + 2));
  const paint = additive ? addPixel : blendPixel;
  for (let y = minY; y <= maxY; y += 1) {
    const dy = y - cy;
    for (let x = minX; x <= maxX; x += 1) {
      const dx = x - cx;
      const dist = Math.hypot(dx, dy);
      const cov = 1 - smoothstep(radius - 0.9, radius + 0.9, dist);
      if (cov > 0.002) {
        paint(buf, x, y, r, g, b, alpha * cov);
      }
    }
  }
}

function drawGlow(buf, cx, cy, radius, r, g, b, strength) {
  const minX = Math.max(0, Math.floor(cx - radius));
  const maxX = Math.min(COVER_WIDTH - 1, Math.ceil(cx + radius));
  const minY = Math.max(0, Math.floor(cy - radius));
  const maxY = Math.min(COVER_HEIGHT - 1, Math.ceil(cy + radius));
  for (let y = minY; y <= maxY; y += 1) {
    const dy = y - cy;
    for (let x = minX; x <= maxX; x += 1) {
      const dx = x - cx;
      const d = Math.hypot(dx, dy) / radius;
      if (d < 1) {
        const falloff = (1 - d) * (1 - d) * (1 - d * 0.35);
        addPixel(buf, x, y, r, g, b, strength * falloff);
      }
    }
  }
}

function drawLineAA(buf, x1, y1, x2, y2, thickness, r, g, b, alpha, additive = false) {
  const half = thickness * 0.5;
  const pad = Math.ceil(half + 2);
  const minX = Math.max(0, Math.floor(Math.min(x1, x2) - pad));
  const maxX = Math.min(COVER_WIDTH - 1, Math.ceil(Math.max(x1, x2) + pad));
  const minY = Math.max(0, Math.floor(Math.min(y1, y2) - pad));
  const maxY = Math.min(COVER_HEIGHT - 1, Math.ceil(Math.max(y1, y2) + pad));
  const vx = x2 - x1;
  const vy = y2 - y1;
  const lenSq = vx * vx + vy * vy || 1;
  const paint = additive ? addPixel : blendPixel;

  for (let y = minY; y <= maxY; y += 1) {
    for (let x = minX; x <= maxX; x += 1) {
      const t = clamp(((x - x1) * vx + (y - y1) * vy) / lenSq, 0, 1);
      const px = x1 + t * vx;
      const py = y1 + t * vy;
      const dist = Math.hypot(x - px, y - py);
      const cov = 1 - smoothstep(half - 0.75, half + 0.75, dist);
      if (cov > 0.002) {
        paint(buf, x, y, r, g, b, alpha * cov);
      }
    }
  }
}

function drawRotatedEllipseRing(buf, cx, cy, rx, ry, angleDeg, thickness, colorA, colorB, alpha) {
  const rad = (angleDeg * Math.PI) / 180;
  const cosA = Math.cos(rad);
  const sinA = Math.sin(rad);
  const maxR = Math.max(rx, ry) + thickness + 4;
  const minX = Math.max(0, Math.floor(cx - maxR));
  const maxX = Math.min(COVER_WIDTH - 1, Math.ceil(cx + maxR));
  const minY = Math.max(0, Math.floor(cy - maxR));
  const maxY = Math.min(COVER_HEIGHT - 1, Math.ceil(cy + maxR));

  for (let y = minY; y <= maxY; y += 1) {
    const dy = y - cy;
    for (let x = minX; x <= maxX; x += 1) {
      const dx = x - cx;
      const ux = dx * cosA + dy * sinA;
      const uy = -dx * sinA + dy * cosA;
      const nx = ux / rx;
      const ny = uy / ry;
      const f = nx * nx + ny * ny - 1;
      const gx = (2 * ux) / (rx * rx);
      const gy = (2 * uy) / (ry * ry);
      const grad = Math.hypot(gx, gy) || 1;
      const dist = Math.abs(f) / grad;
      const cov = 1 - smoothstep(thickness * 0.5 - 0.7, thickness * 0.5 + 0.85, dist);
      if (cov > 0.002) {
        const t = clamp((ux / rx + 1) * 0.5, 0, 1);
        const r = mix(colorA[0], colorB[0], t);
        const g = mix(colorA[1], colorB[1], t);
        const b = mix(colorA[2], colorB[2], t);
        addPixel(buf, x, y, r, g, b, alpha * cov);
      }
    }
  }
}

function drawSparkle(buf, cx, cy, size, r, g, b, alpha) {
  const rad = Math.ceil(size + 2);
  const minX = Math.max(0, Math.floor(cx - rad));
  const maxX = Math.min(COVER_WIDTH - 1, Math.ceil(cx + rad));
  const minY = Math.max(0, Math.floor(cy - rad));
  const maxY = Math.min(COVER_HEIGHT - 1, Math.ceil(cy + rad));
  for (let y = minY; y <= maxY; y += 1) {
    const ay = Math.abs(y - cy) / size;
    for (let x = minX; x <= maxX; x += 1) {
      const ax = Math.abs(x - cx) / size;
      const star = Math.pow(ax, 0.52) + Math.pow(ay, 0.52);
      if (star < 1) {
        const intensity = (1 - star) * (1 - star);
        addPixel(buf, x, y, r, g, b, alpha * intensity);
      }
    }
  }
}

function drawRoundedPanel(buf, x0, y0, w, h, radius, fillRgba, borderRgba) {
  const x1 = x0 + w;
  const y1 = y0 + h;
  const minX = Math.max(0, Math.floor(x0 - 2));
  const maxX = Math.min(COVER_WIDTH - 1, Math.ceil(x1 + 2));
  const minY = Math.max(0, Math.floor(y0 - 2));
  const maxY = Math.min(COVER_HEIGHT - 1, Math.ceil(y1 + 2));
  const cx = x0 + w * 0.5;
  const cy = y0 + h * 0.5;
  const hx = w * 0.5 - radius;
  const hy = h * 0.5 - radius;

  for (let y = minY; y <= maxY; y += 1) {
    for (let x = minX; x <= maxX; x += 1) {
      const qx = Math.abs(x - cx) - hx;
      const qy = Math.abs(y - cy) - hy;
      const dist = Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - radius;
      if (dist <= 1.2) {
        const fillCov = 1 - smoothstep(-0.6, 0.6, dist);
        if (fillCov > 0.002) {
          blendPixel(buf, x, y, fillRgba[0], fillRgba[1], fillRgba[2], fillRgba[3] * fillCov);
        }
        const borderCov = 1 - smoothstep(0.2, 1.3, Math.abs(dist));
        if (borderCov > 0.002) {
          blendPixel(buf, x, y, borderRgba[0], borderRgba[1], borderRgba[2], borderRgba[3] * borderCov);
        }
      }
    }
  }
}

function drawDiamond(buf, cx, cy, rx, ry, r, g, b, alpha, additive = false) {
  const minX = Math.max(0, Math.floor(cx - rx - 2));
  const maxX = Math.min(COVER_WIDTH - 1, Math.ceil(cx + rx + 2));
  const minY = Math.max(0, Math.floor(cy - ry - 2));
  const maxY = Math.min(COVER_HEIGHT - 1, Math.ceil(cy + ry + 2));
  const paint = additive ? addPixel : blendPixel;
  for (let y = minY; y <= maxY; y += 1) {
    const dy = Math.abs(y - cy) / ry;
    for (let x = minX; x <= maxX; x += 1) {
      const dx = Math.abs(x - cx) / rx;
      const d = dx + dy;
      const cov = 1 - smoothstep(0.92, 1.06, d);
      if (cov > 0.002) {
        paint(buf, x, y, r, g, b, alpha * cov);
      }
    }
  }
}

// Clean geometric vector stroke font (coordinates in [0, 1] x [0, 1])
const GLYPHS = {
  A: [[[0, 1], [0.5, 0], [1, 1]], [[0.2, 0.65], [0.8, 0.65]]],
  B: [[[0, 0], [0, 1], [0.7, 1], [0.95, 0.82], [0.95, 0.65], [0.7, 0.5], [0, 0.5]], [[0, 0], [0.68, 0], [0.9, 0.16], [0.9, 0.34], [0.7, 0.5]]],
  C: [[[0.95, 0.18], [0.72, 0], [0.28, 0], [0, 0.25], [0, 0.75], [0.28, 1], [0.72, 1], [0.95, 0.82]]],
  D: [[[0, 0], [0, 1], [0.62, 1], [0.95, 0.75], [0.95, 0.25], [0.62, 0], [0, 0]]],
  E: [[[0.92, 0], [0, 0], [0, 1], [0.92, 1]], [[0, 0.5], [0.74, 0.5]]],
  F: [[[0.92, 0], [0, 0], [0, 1]], [[0, 0.5], [0.72, 0.5]]],
  G: [[[0.95, 0.18], [0.72, 0], [0.28, 0], [0, 0.25], [0, 0.75], [0.28, 1], [0.78, 1], [0.95, 0.8], [0.95, 0.54], [0.56, 0.54]]],
  H: [[[0, 0], [0, 1]], [[0.95, 0], [0.95, 1]], [[0, 0.5], [0.95, 0.5]]],
  I: [[[0.18, 0], [0.82, 0]], [[0.5, 0], [0.5, 1]], [[0.18, 1], [0.82, 1]]],
  K: [[[0, 0], [0, 1]], [[0.95, 0], [0.05, 0.52], [0.98, 1]]],
  L: [[[0, 0], [0, 1], [0.9, 1]]],
  M: [[[0, 1], [0, 0], [0.5, 0.58], [1, 0], [1, 1]]],
  N: [[[0, 1], [0, 0], [0.95, 1], [0.95, 0]]],
  O: [[[0.26, 0], [0.74, 0], [1, 0.24], [1, 0.76], [0.74, 1], [0.26, 1], [0, 0.76], [0, 0.24], [0.26, 0]]],
  P: [[[0, 1], [0, 0], [0.7, 0], [0.95, 0.18], [0.95, 0.4], [0.7, 0.56], [0, 0.56]]],
  R: [[[0, 1], [0, 0], [0.7, 0], [0.95, 0.18], [0.95, 0.38], [0.7, 0.54], [0, 0.54]], [[0.52, 0.54], [0.96, 1]]],
  S: [[[0.92, 0.16], [0.72, 0], [0.24, 0], [0.04, 0.18], [0.04, 0.34], [0.24, 0.48], [0.74, 0.54], [0.96, 0.7], [0.96, 0.84], [0.74, 1], [0.24, 1], [0.04, 0.84]]],
  T: [[[0, 0], [1, 0]], [[0.5, 0], [0.5, 1]]],
  U: [[[0, 0], [0, 0.76], [0.24, 1], [0.76, 1], [1, 0.76], [1, 0]]],
  V: [[[0, 0], [0.5, 1], [1, 0]]],
  W: [[[0, 0], [0.22, 1], [0.5, 0.44], [0.78, 1], [1, 0]]],
  '0': [[[0.26, 0], [0.74, 0], [0.96, 0.24], [0.96, 0.76], [0.74, 1], [0.26, 1], [0.04, 0.76], [0.04, 0.24], [0.26, 0]], [[0.2, 0.82], [0.8, 0.18]]],
  '1': [[[0.26, 0.2], [0.54, 0], [0.54, 1]], [[0.24, 1], [0.84, 1]]],
  '2': [[[0.06, 0.24], [0.28, 0], [0.74, 0], [0.96, 0.2], [0.96, 0.38], [0.06, 1], [0.98, 1]]],
  '-': [[[0.15, 0.5], [0.85, 0.5]]],
  '.': [[[0.45, 0.88], [0.55, 0.88], [0.55, 0.98], [0.45, 0.98], [0.45, 0.88]]],
  ' ': [],
};

function drawVectorText(buf, text, centerX, topY, charW, charH, gap, thickness, color, alpha, glowColor = null) {
  const chars = [...text];
  const totalW = chars.length * charW + Math.max(0, chars.length - 1) * gap;
  let cursorX = centerX - totalW * 0.5;

  for (const ch of chars) {
    const strokes = GLYPHS[ch] || [];
    for (const poly of strokes) {
      for (let i = 0; i < poly.length - 1; i += 1) {
        const [ax, ay] = poly[i];
        const [bx, by] = poly[i + 1];
        const x1 = cursorX + ax * charW;
        const y1 = topY + ay * charH;
        const x2 = cursorX + bx * charW;
        const y2 = topY + by * charH;
        if (glowColor) {
          drawLineAA(buf, x1, y1, x2, y2, thickness + 3.2, glowColor[0], glowColor[1], glowColor[2], 0.2, true);
        }
        drawLineAA(buf, x1, y1, x2, y2, thickness, color[0], color[1], color[2], alpha, false);
      }
    }
    cursorX += charW + gap;
  }
}

function renderTwinAstrolabe(buf, cx, cy) {
  // Twin atmospheric nebulae behind the astrolabe (cool silver-moon left, deep crimson-shadow right)
  drawGlow(buf, cx - 72, cy - 34, 245, 148, 163, 184, 0.22);
  drawGlow(buf, cx - 54, cy - 12, 165, 186, 230, 253, 0.16);
  drawGlow(buf, cx + 76, cy + 32, 245, 190, 18, 60, 0.24);
  drawGlow(buf, cx + 52, cy + 16, 150, 244, 63, 94, 0.16);

  // Outer graduated astrolabe dials
  drawRotatedEllipseRing(buf, cx, cy, 206, 206, 0, 1.1, [148, 163, 184], [225, 29, 72], 0.26);
  drawRotatedEllipseRing(buf, cx, cy, 186, 186, 0, 1.8, [226, 232, 240], [251, 113, 133], 0.44);
  drawRotatedEllipseRing(buf, cx, cy, 174, 174, 0, 1.0, [148, 163, 184], [190, 18, 60], 0.28);
  drawRotatedEllipseRing(buf, cx, cy, 132, 132, 0, 1.1, [203, 213, 225], [244, 63, 94], 0.25);

  // Degree tick marks along outer dial (36 subtle ticks + 8 major cardinal ticks)
  for (let i = 0; i < 36; i += 1) {
    const rad = (i * 10 * Math.PI) / 180;
    const isCardinal = i % 9 === 0;
    const isMajor = i % 3 === 0;
    const rIn = isCardinal ? 166 : isMajor ? 172 : 176;
    const rOut = isCardinal ? 196 : isMajor ? 189 : 184;
    const cosA = Math.cos(rad);
    const sinA = Math.sin(rad);
    const t = clamp((cosA + 1) * 0.5, 0, 1);
    const tr = mix(226, 251, t);
    const tg = mix(232, 113, t);
    const tb = mix(240, 133, t);
    drawLineAA(
      buf,
      cx + cosA * rIn,
      cy + sinA * rIn,
      cx + cosA * rOut,
      cy + sinA * rOut,
      isCardinal ? 2.0 : isMajor ? 1.3 : 0.9,
      tr,
      tg,
      tb,
      isCardinal ? 0.72 : isMajor ? 0.42 : 0.24,
      true
    );
  }

  // Twin interlocking tilted celestial orbital rings
  drawRotatedEllipseRing(buf, cx, cy, 238, 76, -26, 2.1, [241, 245, 249], [148, 163, 184], 0.52);
  drawRotatedEllipseRing(buf, cx, cy, 238, 76, 26, 2.1, [244, 63, 94], [159, 18, 57], 0.54);

  // Inner dark obsidian sanctuary disc so twin crescents pop cleanly
  drawCircleAA(buf, cx, cy, 118, 7, 10, 20, 0.82, false);
  drawRotatedEllipseRing(buf, cx, cy, 118, 118, 0, 1.6, [226, 232, 240], [225, 29, 72], 0.52);

  // Twin Lunar / Shadow-Eclipse Emblem inside the central sanctuary
  const minX = Math.max(0, Math.floor(cx - 122));
  const maxX = Math.min(COVER_WIDTH - 1, Math.ceil(cx + 122));
  const minY = Math.max(0, Math.floor(cy - 122));
  const maxY = Math.min(COVER_HEIGHT - 1, Math.ceil(cy + 122));

  // Left Silver Moon Crescent: outer circle at (cx - 22, cy), cutout at (cx + 10, cy - 4)
  // Right Crimson Eclipse Crescent: outer circle at (cx + 22, cy), cutout at (cx - 10, cy + 4)
  const moonCx = cx - 20;
  const moonCy = cy;
  const moonR = 80;
  const moonCutCx = cx + 10;
  const moonCutCy = cy - 4;
  const moonCutR = 68;

  const shadCx = cx + 20;
  const shadCy = cy;
  const shadR = 80;
  const shadCutCx = cx - 10;
  const shadCutCy = cy + 4;
  const shadCutR = 68;

  for (let y = minY; y <= maxY; y += 1) {
    for (let x = minX; x <= maxX; x += 1) {
      // Silver Moon Crescent
      const dMoon = Math.hypot(x - moonCx, y - moonCy);
      const dMoonCut = Math.hypot(x - moonCutCx, y - moonCutCy);
      const moonOuter = 1 - smoothstep(moonR - 1.1, moonR + 0.9, dMoon);
      const moonInner = smoothstep(moonCutR - 0.9, moonCutR + 1.1, dMoonCut);
      const moonCov = moonOuter * moonInner;
      if (moonCov > 0.002) {
        const shade = clamp(1 - (x - (moonCx - moonR)) / (moonR * 1.45), 0, 1);
        const vertical = clamp(1 - Math.abs(y - (moonCy - 18)) / (moonR * 1.4), 0, 1);
        const lum = 0.42 + 0.42 * shade + 0.24 * vertical;
        const r = clamp(mix(148, 248, lum), 0, 255);
        const g = clamp(mix(163, 250, lum), 0, 255);
        const b = clamp(mix(190, 255, lum), 0, 255);
        blendPixel(buf, x, y, r, g, b, moonCov * 0.96);
      }

      // Crimson Shadow Eclipse Crescent
      const dShad = Math.hypot(x - shadCx, y - shadCy);
      const dShadCut = Math.hypot(x - shadCutCx, y - shadCutCy);
      const shadOuter = 1 - smoothstep(shadR - 1.1, shadR + 0.9, dShad);
      const shadInner = smoothstep(shadCutR - 0.9, shadCutR + 1.1, dShadCut);
      const shadCov = shadOuter * shadInner;
      if (shadCov > 0.002) {
        const rim = 1 - smoothstep(0, 12, Math.abs(dShadCut - shadCutR));
        const shade = clamp((x - (shadCx - shadR * 0.3)) / (shadR * 1.3), 0, 1);
        const r = clamp(mix(136, 244, 0.35 + 0.55 * shade) + rim * 55, 0, 255);
        const g = clamp(mix(19, 63, shade * 0.85) + rim * 65, 0, 255);
        const b = clamp(mix(55, 94, shade * 0.85) + rim * 70, 0, 255);
        blendPixel(buf, x, y, r, g, b, shadCov * 0.96);
      }
    }
  }

  // Slender 8-point celestial star-compass bridging the twin crescents
  drawGlow(buf, cx, cy, 52, 226, 232, 240, 0.38);
  drawGlow(buf, cx + 6, cy + 4, 44, 244, 63, 94, 0.24);
  // Cardinal needles
  drawDiamond(buf, cx, cy, 4.5, 62, 241, 245, 249, 0.92);
  drawDiamond(buf, cx, cy, 62, 4.5, 241, 245, 249, 0.92);
  // Diagonal slender rays
  drawLineAA(buf, cx - 28, cy - 28, cx + 28, cy + 28, 1.5, 203, 213, 225, 0.65, true);
  drawLineAA(buf, cx - 28, cy + 28, cx + 28, cy - 28, 1.5, 251, 113, 133, 0.65, true);
  // Faceted platinum core
  drawDiamond(buf, cx, cy, 13, 17, 15, 23, 42, 0.95);
  drawDiamond(buf, cx, cy, 9.5, 13, 226, 232, 240, 0.95);
  drawDiamond(buf, cx, cy, 4.5, 6.5, 255, 255, 255, 1.0);

  // Cardinal astrolabe diamond vertices
  drawDiamond(buf, cx, cy - 186, 5, 7, 241, 245, 249, 0.92);
  drawDiamond(buf, cx, cy + 186, 5, 7, 251, 113, 133, 0.92);
  drawDiamond(buf, cx - 186, cy, 7, 5, 226, 232, 240, 0.92);
  drawDiamond(buf, cx + 186, cy, 7, 5, 244, 63, 94, 0.92);
}

export function renderCoverRgb() {
  const buf = new Uint8Array(COVER_WIDTH * COVER_HEIGHT * 3);

  // 1. Deep obsidian-midnight celestial twilight gradient with refined vignette
  for (let y = 0; y < COVER_HEIGHT; y += 1) {
    const ty = y / (COVER_HEIGHT - 1);
    const bgR = mix(7, 17, Math.pow(ty, 0.95));
    const bgG = mix(8, 20, Math.pow(ty, 0.92));
    const bgB = mix(18, 34, Math.pow(ty, 0.88));
    for (let x = 0; x < COVER_WIDTH; x += 1) {
      const tx = (x / (COVER_WIDTH - 1)) * 2 - 1;
      const vy = ty * 2 - 1;
      const edgeDist = Math.hypot(tx * 0.9, vy * 0.8);
      const vignette = 1 - 0.36 * smoothstep(0.42, 1.25, edgeDist);
      const idx = (y * COVER_WIDTH + x) * 3;
      buf[idx] = Math.round(clamp(bgR * vignette, 0, 255));
      buf[idx + 1] = Math.round(clamp(bgG * vignette, 0, 255));
      buf[idx + 2] = Math.round(clamp(bgB * vignette, 0, 255));
    }
  }

  // 2. Deterministic fine starfield
  const rand = mulberry32(0x4b533032);
  const starPalette = [
    [248, 250, 252],
    [203, 213, 225],
    [186, 230, 253],
    [253, 164, 175],
  ];
  for (let i = 0; i < 185; i += 1) {
    const sx = 34 + rand() * (COVER_WIDTH - 68);
    const sy = 34 + rand() * (COVER_HEIGHT - 68);
    if (sx > 62 && sx < 538 && sy > 580 && sy < 726) continue;
    const radius = 0.65 + rand() * 1.25;
    const alpha = 0.18 + rand() * 0.58;
    const col = starPalette[Math.floor(rand() * starPalette.length)];
    drawCircleAA(buf, sx, sy, radius, col[0], col[1], col[2], alpha, true);
  }

  // Curated slender celestial sparkles
  const sparkles = [
    [108, 134, 13, [226, 232, 240], 0.84],
    [492, 152, 12, [253, 164, 175], 0.78],
    [88, 430, 10, [186, 230, 253], 0.72],
    [514, 424, 14, [244, 63, 94], 0.82],
    [152, 536, 9, [203, 213, 225], 0.68],
    [454, 530, 10, [251, 113, 133], 0.72],
    [300, 96, 15, [248, 250, 252], 0.88],
  ];
  for (const [sx, sy, sz, col, al] of sparkles) {
    drawSparkle(buf, sx, sy, sz, col[0], col[1], col[2], al);
  }

  // 3. Central twin-eclipse astrolabe emblem
  const emblemX = 300;
  const emblemY = 336;
  renderTwinAstrolabe(buf, emblemX, emblemY);

  // 4. Orbital world nodes (2 luminous active worlds + 2 subtle platinum slots)
  const nodes = [
    [104, 246, 8.5, [226, 232, 240], 0.52],
    [496, 426, 8.5, [244, 63, 94], 0.56],
    [486, 238, 6.0, [148, 163, 184], 0.28],
    [114, 434, 6.0, [148, 163, 184], 0.28],
  ];
  for (const [nx, ny, nr, col, glowStr] of nodes) {
    drawGlow(buf, nx, ny, nr * 3.4, col[0], col[1], col[2], glowStr);
    drawCircleAA(buf, nx, ny, nr, col[0], col[1], col[2], 0.94, false);
    drawCircleAA(buf, nx - nr * 0.26, ny - nr * 0.26, nr * 0.34, 255, 255, 255, 0.86, false);
  }

  // 5. Refined gothic-geometric double frame border & corner accents
  const mOuter = 22;
  const mInner = 30;
  drawLineAA(buf, mOuter, mOuter, COVER_WIDTH - mOuter, mOuter, 1.2, 203, 213, 225, 0.38);
  drawLineAA(buf, mOuter, COVER_HEIGHT - mOuter, COVER_WIDTH - mOuter, COVER_HEIGHT - mOuter, 1.2, 244, 63, 94, 0.36);
  drawLineAA(buf, mOuter, mOuter, mOuter, COVER_HEIGHT - mOuter, 1.2, 148, 163, 184, 0.3);
  drawLineAA(buf, COVER_WIDTH - mOuter, mOuter, COVER_WIDTH - mOuter, COVER_HEIGHT - mOuter, 1.2, 190, 18, 60, 0.3);

  drawLineAA(buf, mInner, mInner, COVER_WIDTH - mInner, mInner, 0.9, 148, 163, 184, 0.22);
  drawLineAA(buf, mInner, COVER_HEIGHT - mInner, COVER_WIDTH - mInner, COVER_HEIGHT - mInner, 0.9, 148, 163, 184, 0.22);
  drawLineAA(buf, mInner, mInner, mInner, COVER_HEIGHT - mInner, 0.9, 148, 163, 184, 0.18);
  drawLineAA(buf, COVER_WIDTH - mInner, mInner, COVER_WIDTH - mInner, COVER_HEIGHT - mInner, 0.9, 148, 163, 184, 0.18);

  // Sharp corner L-brackets
  const bm = 34;
  const bl = 26;
  const corners = [
    [bm, bm, 1, 1, [226, 232, 240]],
    [COVER_WIDTH - bm, bm, -1, 1, [251, 113, 133]],
    [bm, COVER_HEIGHT - bm, 1, -1, [203, 213, 225]],
    [COVER_WIDTH - bm, COVER_HEIGHT - bm, -1, -1, [244, 63, 94]],
  ];
  for (const [cx, cy, sx, sy, col] of corners) {
    drawLineAA(buf, cx, cy, cx + sx * bl, cy, 2.2, col[0], col[1], col[2], 0.82);
    drawLineAA(buf, cx, cy, cx, cy + sy * bl, 2.2, col[0], col[1], col[2], 0.82);
  }

  // Top & bottom center diamond medallions
  drawDiamond(buf, 300, mOuter, 7, 7, 226, 232, 240, 0.9);
  drawDiamond(buf, 300, COVER_HEIGHT - mOuter, 7, 7, 251, 113, 133, 0.9);

  // 6. Lower dignified obsidian plaque & neutral geometric typography
  drawRoundedPanel(buf, 66, 590, 468, 124, 12, [8, 11, 22, 0.84], [148, 163, 184, 0.42]);
  drawVectorText(buf, 'KINDER SURPRISE', 300, 613, 18.5, 27, 7.5, 2.6, [241, 245, 249], 0.98, [148, 163, 184]);

  // Decorative silver-to-crimson hairline divider
  drawLineAA(buf, 114, 658, 282, 658, 1.2, 226, 232, 240, 0.56);
  drawLineAA(buf, 318, 658, 486, 658, 1.2, 244, 63, 94, 0.56);
  drawDiamond(buf, 300, 658, 5.5, 5.5, 248, 250, 252, 0.92);

  drawVectorText(buf, 'MULTI-WORLD CHRONICLE V0.2', 300, 675, 10.4, 14.5, 4.1, 1.65, [203, 213, 225], 0.92);

  return buf;
}

export function encodeRgbPng(rgb, width = COVER_WIDTH, height = COVER_HEIGHT) {
  const rowBytes = width * 3;
  // Use PNG Sub filter (type 1) for compact lossless gradient encoding
  const filtered = Buffer.alloc((rowBytes + 1) * height);
  for (let y = 0; y < height; y += 1) {
    const srcOffset = y * rowBytes;
    const dstOffset = y * (rowBytes + 1);
    filtered[dstOffset] = 1; // Filter type 1: Sub
    for (let i = 0; i < rowBytes; i += 1) {
      const cur = rgb[srcOffset + i];
      const left = i >= 3 ? rgb[srcOffset + i - 3] : 0;
      filtered[dstOffset + 1 + i] = (cur - left) & 0xff;
    }
  }

  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth: 8
  ihdr[9] = 2; // color type: 2 (Truecolor RGB)
  ihdr[10] = 0; // compression: deflate
  ihdr[11] = 0; // filter: adaptive
  ihdr[12] = 0; // interlace: none

  const idatData = zlib.deflateSync(filtered, { level: 9 });

  return Buffer.concat([
    PNG_SIGNATURE,
    createPngChunk('IHDR', ihdr),
    createPngChunk('IDAT', idatData),
    createPngChunk('IEND', Buffer.alloc(0)),
  ]);
}

export function verifyCleanCoverPng(pngBuffer) {
  if (pngBuffer.length < 33 || !pngBuffer.subarray(0, 8).equals(PNG_SIGNATURE)) {
    throw new Error('Invalid PNG signature');
  }
  let offset = 8;
  let width = 0;
  let height = 0;
  let bitDepth = 0;
  let colorType = 0;
  const chunkTypes = [];

  while (offset < pngBuffer.length) {
    const length = pngBuffer.readUInt32BE(offset);
    const type = pngBuffer.subarray(offset + 4, offset + 8).toString('ascii');
    const data = pngBuffer.subarray(offset + 8, offset + 8 + length);
    const storedCrc = pngBuffer.readUInt32BE(offset + 8 + length);
    const computedCrc = crc32(pngBuffer.subarray(offset + 4, offset + 8 + length));
    if (storedCrc !== computedCrc) {
      throw new Error(`CRC mismatch on chunk ${type}`);
    }
    chunkTypes.push(type);
    if (type === 'IHDR') {
      width = data.readUInt32BE(0);
      height = data.readUInt32BE(4);
      bitDepth = data[8];
      colorType = data[9];
    }
    if (type === 'tEXt' || type === 'iTXt' || type === 'zTXt') {
      throw new Error(`Unexpected text metadata chunk found in clean cover shell: ${type}`);
    }
    offset += 12 + length;
    if (type === 'IEND') break;
  }

  if (width !== COVER_WIDTH || height !== COVER_HEIGHT || bitDepth !== 8 || colorType !== 2) {
    throw new Error(`Unexpected IHDR format: ${width}x${height} depth=${bitDepth} colorType=${colorType}`);
  }
  if (chunkTypes[chunkTypes.length - 1] !== 'IEND') {
    throw new Error('Missing IEND terminator chunk');
  }
  return { width, height, bitDepth, colorType, chunkTypes, bytes: pngBuffer.length };
}

export function generateCover(outputPath = OUTPUT_PATH) {
  const rgb = renderCoverRgb();
  const pngBuffer = encodeRgbPng(rgb, COVER_WIDTH, COVER_HEIGHT);
  const info = verifyCleanCoverPng(pngBuffer);
  fs.mkdirSync(path.dirname(outputPath), { recursive: true });
  fs.writeFileSync(outputPath, pngBuffer);
  const sha256 = crypto.createHash('sha256').update(pngBuffer).digest('hex').toUpperCase();
  return { ...info, sha256, outputPath };
}

const isDirectRun = process.argv[1] && path.resolve(process.argv[1]) === __filename;
if (isDirectRun) {
  const result = generateCover();
  console.log(
    `[cover] generated ${path.relative(ROOT_DIR, result.outputPath)} (${result.width}x${result.height}, 24-bit RGB, ${result.bytes} bytes, chunks=${result.chunkTypes.join(',')}, sha256=${result.sha256})`
  );
}
