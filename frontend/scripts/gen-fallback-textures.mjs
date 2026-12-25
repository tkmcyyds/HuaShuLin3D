/**
 * 生成内置纹理 PNG（无外部依赖，避免损坏的 JPEG 导致 Babylon 贴图变黑）
 */
import { writeFileSync, mkdirSync } from "node:fs";
import { deflateSync } from "node:zlib";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const outDir = join(__dirname, "../public/textures");
mkdirSync(outDir, { recursive: true });

function crc32(buf) {
  let c = ~0;
  for (let i = 0; i < buf.length; i++) {
    c ^= buf[i];
    for (let k = 0; k < 8; k++) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
  }
  return ~c >>> 0;
}

function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const typeBuf = Buffer.from(type);
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
  return Buffer.concat([len, typeBuf, data, crcBuf]);
}

function makePng(width, height, pixelFn) {
  const raw = Buffer.alloc((width * 3 + 1) * height);
  for (let y = 0; y < height; y++) {
    const row = y * (width * 3 + 1);
    raw[row] = 0;
    for (let x = 0; x < width; x++) {
      const [r, g, b] = pixelFn(x, y, width, height);
      const i = row + 1 + x * 3;
      raw[i] = r;
      raw[i + 1] = g;
      raw[i + 2] = b;
    }
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8;
  ihdr[9] = 2;
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk("IHDR", ihdr),
    chunk("IDAT", deflateSync(raw)),
    chunk("IEND", Buffer.alloc(0))
  ]);
}

/** 砖墙：红砖 + 灰浆网格 */
function brickPixel(x, y) {
  const brickW = 64;
  const brickH = 32;
  const mortar = 4;
  const row = Math.floor(y / brickH);
  const offset = row % 2 === 0 ? 0 : brickW / 2;
  const lx = (x + offset) % brickW;
  const ly = y % brickH;
  if (lx < mortar || ly < mortar) {
    return [170, 168, 162];
  }
  const n = ((x * 7 + y * 3) % 11) - 5;
  return [170 + n, 72 + n, 52 + n];
}

/** 织物：交错编织纹 */
function fabricPixel(x, y) {
  const cell = 16;
  const cx = x % cell;
  const cy = y % cell;
  const warp = cx < cell / 2;
  const weft = cy < cell / 2;
  const highlight = warp === weft;
  const base = highlight ? 210 : 175;
  const n = ((x * 3 + y * 5) % 9) - 4;
  return [base + n, base + n - 8, base + n - 14];
}

/** 石材：灰度颗粒 */
function stonePixel(x, y) {
  const n =
    Math.sin(x * 0.11) * 12 +
    Math.cos(y * 0.09) * 10 +
    ((x * 17 + y * 23) % 31) -
    15;
  const v = 128 + n;
  return [v, v - 4, v - 8];
}

/** 大理石 */
function marblePixel(x, y) {
  const n = Math.sin(x * 0.08) * Math.cos(y * 0.06) * 18 + ((x + y) % 17);
  const v = 210 + n;
  return [v, v, v + 8];
}

/** 混凝土 */
function concretePixel(x, y) {
  const n = ((x * 13 + y * 7) % 29) - 14;
  const v = 145 + n;
  return [v, v - 2, v - 6];
}

/** 沙地 */
function sandPixel(x, y) {
  const n = ((x * 5 + y * 11) % 23) - 11;
  const v = 205 + n;
  return [v, v - 18, v - 42];
}

/** 金属：拉丝条纹 */
function metalPixel(x, y) {
  const stripe = Math.sin(y * 0.35) * 8 + ((x + y) % 7);
  const v = 150 + stripe;
  return [v, v + 2, v + 6];
}

const SIZE = 512;
const presets = {
  brick: brickPixel,
  fabric: fabricPixel,
  stone: stonePixel,
  marble: marblePixel,
  concrete: concretePixel,
  sand: sandPixel,
  metal: metalPixel
};

for (const [name, fn] of Object.entries(presets)) {
  writeFileSync(join(outDir, `${name}.png`), makePng(SIZE, SIZE, fn));
  console.log("wrote", `${name}.png`);
}
