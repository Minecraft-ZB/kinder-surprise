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
        const falloff = (1 - d) * (1 - d);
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
      const cov = 1 - smoothstep(thickness * 0.5 - 0.7, thickness * 0.5 + 0.8, dist);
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
      const star = Math.pow(ax, 0.55) + Math.pow(ay, 0.55);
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
          drawLineAA(buf, x1, y1, x2, y2, thickness + 3.2, glowColor[0], glowColor[1], glowColor[2], 0.22, true);
        }
        drawLineAA(buf, x1, y1, x2, y2, thickness, color[0], color[1], color[2], alpha, false);
      }
    }
    cursorX += charW + gap;
  }
}

function renderCapsuleEmblem(buf, cx, cy) {
  const rx = 112;
  const ry = 144;
  const seamBaseY = cy + 8;

  // Ambient aura behind capsule
  drawGlow(buf, cx - 26, cy - 52, 210, 245, 158, 11, 0.22);
  drawGlow(buf, cx + 28, cy + 56, 220, 56, 189, 248, 0.26);

  // Subtle horizontal light bloom along the capsule opening seam
  for (let x = cx - 150; x <= cx + 150; x += 1) {
    const dx = Math.abs(x - cx) / 150;
    const horiz = Math.max(0, 1 - dx * dx);
    for (let y = seamBaseY - 26; y <= seamBaseY + 26; y += 1) {
      const dy = Math.abs(y - seamBaseY) / 26;
      const vert = Math.max(0, 1 - dy);
      const glow = horiz * vert * vert;
      if (glow > 0.005) {
        addPixel(buf, x, y, 254, 240, 170, glow * 0.34);
        addPixel(buf, x, y, 56, 189, 248, glow * 0.28);
      }
    }
  }

  // Render ovoid capsule shells with smooth 3D lighting
  const minX = Math.max(0, Math.floor(cx - rx - 16));
  const maxX = Math.min(COVER_WIDTH - 1, Math.ceil(cx + rx + 16));
  const minY = Math.max(0, Math.floor(cy - ry - 16));
  const maxY = Math.min(COVER_HEIGHT - 1, Math.ceil(cy + ry + 16));

  const lx = -0.46;
  const ly = -0.62;
  const lz = 0.635;

  for (let y = minY; y <= maxY; y += 1) {
    const ny = (y - cy) / ry;
    const taper = 1 + 0.13 * ny; // narrower at top, fuller rounded base
    const effRx = rx * taper;
    for (let x = minX; x <= maxX; x += 1) {
      const nx = (x - cx) / effRx;
      const r2 = nx * nx + ny * ny;
      const radial = Math.sqrt(r2);
      const eggCov = 1 - smoothstep(0.986, 1.006, radial);
      if (eggCov <= 0.002) continue;

      const seamCurve = seamBaseY + 9 * (1 - clamp(nx * nx, 0, 1));
      const distFromSeam = y - seamCurve;

      // Normal vector on stylized 3D egg surface
      const nz = Math.sqrt(Math.max(0.02, 1 - Math.min(0.99, r2)));
      const nLen = Math.hypot(nx, ny, nz);
      const vx = nx / nLen;
      const vy = ny / nLen;
      const vz = nz / nLen;
      const diff = clamp(vx * lx + vy * ly + vz * lz, 0, 1);

      // Blinn-Phong specular highlight
      const hx = lx;
      const hy = ly;
      const hz = lz + 1;
      const hLen = Math.hypot(hx, hy, hz);
      const spec = Math.pow(clamp((vx * hx + vy * hy + vz * hz) / hLen, 0, 1), 28);
      const fresnel = Math.pow(1 - vz, 2.6);

      if (distFromSeam < -7) {
        // Upper dome: warm golden-amber metallic finish
        const lipFade = 1 - smoothstep(-9, -7, distFromSeam);
        const cov = eggCov * lipFade;
        const shade = 0.28 + 0.72 * diff;
        const baseR = mix(194, 253, shade);
        const baseG = mix(72, 206, shade);
        const baseB = mix(16, 74, shade);
        let r = baseR + spec * 185 + fresnel * 62;
        let g = baseG + spec * 175 + fresnel * 44;
        let b = baseB + spec * 130 + fresnel * 18;

        // Golden trim band near opening seam
        const trim = smoothstep(-19, -14, distFromSeam) * (1 - smoothstep(-10, -7.5, distFromSeam));
        r = mix(r, 255, trim * 0.45);
        g = mix(g, 245, trim * 0.45);
        b = mix(b, 196, trim * 0.35);

        blendPixel(buf, x, y, clamp(r, 0, 255), clamp(g, 0, 255), clamp(b, 0, 255), cov);
      } else if (distFromSeam > 7) {
        // Lower dome: cool glacier-cyan to deep sapphire metallic finish
        const lipFade = smoothstep(7, 9, distFromSeam);
        const cov = eggCov * lipFade;
        const shade = 0.24 + 0.76 * diff;
        const baseR = mix(8, 96, shade);
        const baseG = mix(64, 204, shade);
        const baseB = mix(118, 250, shade);
        let r = baseR + spec * 155 + fresnel * 35;
        let g = baseG + spec * 185 + fresnel * 92;
        let b = baseB + spec * 210 + fresnel * 120;

        // Bright ice-cyan trim band near opening seam
        const trim = (1 - smoothstep(14, 19, distFromSeam)) * smoothstep(7.5, 10, distFromSeam);
        r = mix(r, 224, trim * 0.45);
        g = mix(g, 242, trim * 0.45);
        b = mix(b, 254, trim * 0.45);

        blendPixel(buf, x, y, clamp(r, 0, 255), clamp(g, 0, 255), clamp(b, 0, 255), cov);
      } else {
        // Inner rift gap between upper & lower capsule halves
        const innerFade = 1 - Math.abs(distFromSeam) / 8;
        blendPixel(buf, x, y, 8, 16, 36, eggCov * 0.92);
        addPixel(buf, x, y, 254, 240, 170, eggCov * innerFade * 0.65);
        addPixel(buf, x, y, 56, 189, 248, eggCov * innerFade * 0.55);
      }
    }
  }

  // Faceted luminous core crystal suspended in the equatorial gap
  const coreY = seamBaseY + 7;
  drawGlow(buf, cx, coreY, 44, 254, 243, 199, 0.65);
  drawDiamond(buf, cx, coreY, 20, 26, 14, 165, 233, 0.92);
  drawDiamond(buf, cx, coreY, 13, 18, 254, 240, 138, 0.95);
  drawDiamond(buf, cx, coreY, 6, 9, 255, 255, 255, 1.0);
}

export function renderCoverRgb() {
  const buf = new Uint8Array(COVER_WIDTH * COVER_HEIGHT * 3);

  // 1. Deep cosmic indigo-to-teal background gradient with subtle vignette
  for (let y = 0; y < COVER_HEIGHT; y += 1) {
    const ty = y / (COVER_HEIGHT - 1);
    const bgR = mix(7, 11, ty);
    const bgG = mix(11, 38, Math.pow(ty, 0.92));
    const bgB = mix(30, 58, Math.pow(ty, 0.85));
    for (let x = 0; x < COVER_WIDTH; x += 1) {
      const tx = (x / (COVER_WIDTH - 1)) * 2 - 1;
      const vy = ty * 2 - 1;
      const edgeDist = Math.hypot(tx * 0.88, vy * 0.78);
      const vignette = 1 - 0.34 * smoothstep(0.45, 1.28, edgeDist);
      const idx = (y * COVER_WIDTH + x) * 3;
      buf[idx] = Math.round(clamp(bgR * vignette, 0, 255));
      buf[idx + 1] = Math.round(clamp(bgG * vignette, 0, 255));
      buf[idx + 2] = Math.round(clamp(bgB * vignette, 0, 255));
    }
  }

  // 2. Subtle geometric background rings centered on the emblem
  const emblemX = 300;
  const emblemY = 335;
  drawRotatedEllipseRing(buf, emblemX, emblemY, 166, 166, 0, 1.2, [56, 189, 248], [245, 158, 11], 0.16);
  drawRotatedEllipseRing(buf, emblemX, emblemY, 218, 218, 0, 1.0, [125, 211, 252], [129, 140, 248], 0.12);
  drawRotatedEllipseRing(buf, emblemX, emblemY, 242, 82, -22, 1.8, [56, 189, 248], [251, 191, 36], 0.38);
  drawRotatedEllipseRing(buf, emblemX, emblemY, 234, 74, 24, 1.5, [251, 191, 36], [56, 189, 248], 0.32);

  // 3. Deterministic starfield
  const rand = mulberry32(0x4b535031);
  const starPalette = [
    [248, 250, 252],
    [186, 230, 253],
    [254, 240, 138],
    [199, 210, 254],
  ];
  for (let i = 0; i < 165; i += 1) {
    const sx = 36 + rand() * (COVER_WIDTH - 72);
    const sy = 36 + rand() * (COVER_HEIGHT - 72);
    // Keep text plaque area calm
    if (sx > 65 && sx < 535 && sy > 575 && sy < 720) continue;
    const radius = 0.7 + rand() * 1.45;
    const alpha = 0.25 + rand() * 0.65;
    const col = starPalette[Math.floor(rand() * starPalette.length)];
    drawCircleAA(buf, sx, sy, radius, col[0], col[1], col[2], alpha, true);
  }

  // Curated 4-point sparkles
  const sparkles = [
    [116, 148, 13, [254, 240, 138], 0.85],
    [486, 174, 15, [125, 211, 252], 0.88],
    [94, 412, 11, [186, 230, 253], 0.78],
    [508, 438, 12, [253, 224, 71], 0.82],
    [164, 520, 10, [167, 139, 250], 0.72],
    [442, 514, 11, [52, 211, 153], 0.76],
    [300, 102, 14, [254, 249, 195], 0.86],
  ];
  for (const [sx, sy, sz, col, al] of sparkles) {
    drawSparkle(buf, sx, sy, sz, col[0], col[1], col[2], al);
  }

  // 4. Central Kinder-Surprise capsule emblem
  renderCapsuleEmblem(buf, emblemX, emblemY);

  // 5. Four orbiting world-cartridge nodes (symbolizing pluggable worlds)
  const nodes = [
    [112, 258, 9, [56, 189, 248]],
    [496, 246, 8.5, [251, 191, 36]],
    [474, 424, 8, [52, 211, 153]],
    [134, 438, 8, [167, 139, 250]],
  ];
  for (const [nx, ny, nr, col] of nodes) {
    drawGlow(buf, nx, ny, nr * 3.2, col[0], col[1], col[2], 0.45);
    drawCircleAA(buf, nx, ny, nr, col[0], col[1], col[2], 0.96, false);
    drawCircleAA(buf, nx - nr * 0.28, ny - nr * 0.28, nr * 0.35, 255, 255, 255, 0.88, false);
  }

  // 6. Crisp frame border & corner ornaments
  const m = 26;
  const xL = m;
  const xR = COVER_WIDTH - m;
  const yT = m;
  const yB = COVER_HEIGHT - m;
  drawLineAA(buf, xL, yT, xR, yT, 1.5, 251, 191, 36, 0.48);
  drawLineAA(buf, xL, yB, xR, yB, 1.5, 56, 189, 248, 0.48);
  drawLineAA(buf, xL, yT, xL, yB, 1.5, 125, 211, 252, 0.36);
  drawLineAA(buf, xR, yT, xR, yB, 1.5, 125, 211, 252, 0.36);

  // Inner L-brackets
  const bm = 36;
  const bl = 26;
  const corners = [
    [bm, bm, 1, 1, [253, 224, 71]],
    [COVER_WIDTH - bm, bm, -1, 1, [253, 224, 71]],
    [bm, COVER_HEIGHT - bm, 1, -1, [125, 211, 252]],
    [COVER_WIDTH - bm, COVER_HEIGHT - bm, -1, -1, [125, 211, 252]],
  ];
  for (const [cx, cy, sx, sy, col] of corners) {
    drawLineAA(buf, cx, cy, cx + sx * bl, cy, 2.4, col[0], col[1], col[2], 0.86);
    drawLineAA(buf, cx, cy, cx, cy + sy * bl, 2.4, col[0], col[1], col[2], 0.86);
  }

  // Top & bottom center diamond crests
  drawDiamond(buf, 300, yT, 7, 7, 254, 240, 138, 0.92);
  drawDiamond(buf, 300, yB, 7, 7, 125, 211, 252, 0.92);

  // 7. Lower title plaque & crisp geometric typography
  drawRoundedPanel(buf, 68, 586, 464, 126, 14, [9, 18, 38, 0.78], [56, 189, 248, 0.44]);
  drawVectorText(buf, 'KINDER SURPRISE', 300, 610, 19, 28, 7.5, 2.8, [254, 240, 184], 0.98, [245, 158, 11]);

  // Decorative divider inside plaque
  drawLineAA(buf, 118, 656, 282, 656, 1.2, 251, 191, 36, 0.52);
  drawLineAA(buf, 318, 656, 482, 656, 1.2, 56, 189, 248, 0.52);
  drawDiamond(buf, 300, 656, 5, 5, 254, 249, 195, 0.9);

  drawVectorText(buf, 'MULTI-WORLD FRAMEWORK V0.1', 300, 673, 10.5, 15, 4.2, 1.7, [186, 230, 253], 0.92);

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
