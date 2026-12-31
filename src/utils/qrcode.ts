// Compact zero-dependency QR Code SVG generator
// Adapted from Kazuhiko Arase's MIT-licensed qrcode-generator

type EcLevel = 'L' | 'M' | 'Q' | 'H';

const EC_MAP: Record<EcLevel, number> = { L: 1, M: 0, Q: 3, H: 2 };

const PATTERN_POSITION_TABLE: number[][] = [
  [],
  [6, 18],
  [6, 22],
  [6, 26],
  [6, 30],
  [6, 34],
  [6, 22, 38],
  [6, 24, 42],
  [6, 26, 46],
  [6, 28, 50],
  [6, 30, 54],
  [6, 32, 58],
  [6, 34, 62],
  [6, 26, 46, 66],
  [6, 26, 48, 70],
  [6, 26, 50, 74],
  [6, 30, 54, 78],
  [6, 30, 56, 82],
  [6, 30, 58, 86],
  [6, 34, 62, 90],
  [6, 28, 50, 72, 94],
  [6, 26, 50, 74, 98],
  [6, 30, 54, 78, 102],
  [6, 28, 54, 80, 106],
  [6, 32, 58, 84, 110],
  [6, 30, 58, 86, 114],
  [6, 34, 62, 90, 118],
  [6, 26, 50, 74, 98, 122],
  [6, 30, 54, 78, 102, 126],
  [6, 26, 52, 78, 104, 130],
  [6, 30, 56, 82, 108, 134],
  [6, 34, 60, 86, 112, 138],
  [6, 30, 58, 86, 114, 142],
  [6, 34, 62, 90, 118, 146],
  [6, 30, 54, 78, 102, 126, 150],
  [6, 24, 50, 76, 102, 128, 154],
  [6, 28, 54, 80, 106, 132, 158],
  [6, 32, 58, 84, 110, 136, 162],
  [6, 26, 54, 82, 110, 138, 166],
  [6, 30, 58, 86, 114, 142, 170],
];

const RS_BLOCK_TABLE: number[][] = [
  [1, 26, 19], [1, 26, 16], [1, 26, 13], [1, 26, 9],
  [1, 44, 34], [1, 44, 28], [1, 44, 22], [1, 44, 16],
  [1, 70, 55], [1, 70, 44], [2, 35, 17], [2, 35, 13],
  [1, 100, 80], [2, 50, 32], [2, 50, 24], [4, 25, 9],
  [1, 134, 108], [2, 67, 43], [2, 33, 15, 2, 34, 16], [2, 33, 11, 2, 34, 12],
  [2, 86, 68], [4, 43, 27], [4, 43, 19], [4, 43, 15],
  [2, 98, 78], [4, 49, 31], [2, 32, 14, 4, 33, 15], [4, 39, 13, 1, 40, 14],
  [2, 121, 97], [2, 60, 38, 2, 61, 39], [4, 40, 18, 2, 41, 19], [4, 40, 14, 2, 41, 15],
  [2, 146, 116], [3, 58, 36, 2, 59, 37], [4, 36, 16, 4, 37, 17], [4, 36, 12, 4, 37, 13],
  [2, 86, 68, 2, 87, 69], [4, 69, 43, 1, 70, 44], [6, 43, 19, 2, 44, 20], [6, 43, 15, 2, 44, 16],
  [4, 101, 81], [1, 80, 50, 4, 81, 51], [4, 50, 22, 4, 51, 23], [3, 36, 12, 8, 37, 13],
  [2, 116, 92, 2, 117, 93], [6, 58, 36, 2, 59, 37], [4, 46, 20, 6, 47, 21], [7, 42, 14, 4, 43, 15],
  [4, 133, 107], [8, 59, 37, 1, 60, 38], [8, 44, 20, 4, 45, 21], [12, 33, 11, 4, 34, 12],
  [3, 145, 115, 1, 146, 116], [4, 64, 40, 5, 65, 41], [11, 36, 16, 5, 37, 17], [11, 36, 12, 5, 37, 13],
  [5, 109, 87, 1, 110, 88], [5, 65, 41, 5, 66, 42], [5, 54, 24, 7, 55, 25], [11, 36, 12, 7, 37, 13],
  [5, 122, 98, 1, 123, 99], [7, 73, 45, 3, 74, 46], [15, 43, 19, 2, 44, 20], [3, 45, 15, 13, 46, 16],
  [1, 135, 107, 5, 136, 108], [10, 74, 46, 1, 75, 47], [1, 50, 22, 15, 51, 23], [2, 42, 14, 17, 43, 15],
  [5, 150, 120, 1, 151, 121], [9, 69, 43, 4, 70, 44], [17, 50, 22, 1, 51, 23], [2, 42, 14, 19, 43, 15],
  [3, 141, 113, 4, 142, 114], [3, 70, 44, 11, 71, 45], [17, 47, 21, 4, 48, 22], [9, 39, 13, 16, 40, 14],
  [3, 135, 107, 5, 136, 108], [3, 67, 41, 13, 68, 42], [15, 54, 24, 5, 55, 25], [15, 43, 15, 10, 44, 16],
];

const EXP_TABLE = new Array<number>(256);
const LOG_TABLE = new Array<number>(256);
for (let i = 0; i < 8; i++) EXP_TABLE[i] = 1 << i;
for (let i = 8; i < 256; i++) {
  EXP_TABLE[i] = EXP_TABLE[i - 4] ^ EXP_TABLE[i - 5] ^ EXP_TABLE[i - 6] ^ EXP_TABLE[i - 8];
}
for (let i = 0; i < 255; i++) LOG_TABLE[EXP_TABLE[i]] = i;

const gexp = (n: number): number => {
  let v = n;
  while (v < 0) v += 255;
  while (v >= 256) v -= 255;
  return EXP_TABLE[v];
};

const glog = (n: number): number => {
  if (n < 1) throw new Error(`glog(${n})`);
  return LOG_TABLE[n];
};

class Poly {
  nums: number[];
  constructor(num: number[], shift: number) {
    let offset = 0;
    while (offset < num.length && num[offset] === 0) offset++;
    this.nums = new Array<number>(num.length - offset + shift).fill(0);
    for (let i = 0; i < num.length - offset; i++) this.nums[i] = num[i + offset];
  }
  get(i: number) { return this.nums[i]; }
  get len() { return this.nums.length; }
  multiply(e: Poly): Poly {
    const out = new Array<number>(this.len + e.len - 1).fill(0);
    for (let i = 0; i < this.len; i++) {
      for (let j = 0; j < e.len; j++) {
        out[i + j] ^= gexp(glog(this.get(i)) + glog(e.get(j)));
      }
    }
    return new Poly(out, 0);
  }
  mod(e: Poly): Poly {
    if (this.len - e.len < 0) return this;
    const ratio = glog(this.get(0)) - glog(e.get(0));
    const out = [...this.nums];
    for (let i = 0; i < e.len; i++) {
      out[i] ^= gexp(glog(e.get(i)) + ratio);
    }
    return new Poly(out, 0).mod(e);
  }
}

function getEcPoly(ecLen: number): Poly {
  let a = new Poly([1], 0);
  for (let i = 0; i < ecLen; i++) a = a.multiply(new Poly([1, gexp(i)], 0));
  return a;
}

function getBchDigit(data: number): number {
  let d = 0;
  let n = data;
  while (n !== 0) {
    d++;
    n >>>= 1;
  }
  return d;
}

const G15 = (1 << 10) | (1 << 8) | (1 << 5) | (1 << 4) | (1 << 2) | (1 << 1) | 1;
const G18 = (1 << 12) | (1 << 11) | (1 << 10) | (1 << 9) | (1 << 8) | (1 << 5) | (1 << 2) | 1;
const G15_MASK = (1 << 14) | (1 << 12) | (1 << 10) | (1 << 4) | (1 << 1);

function getBchTypeInfo(data: number): number {
  let d = data << 10;
  while (getBchDigit(d) - getBchDigit(G15) >= 0) {
    d ^= G15 << (getBchDigit(d) - getBchDigit(G15));
  }
  return ((data << 10) | d) ^ G15_MASK;
}

function getBchTypeNumber(data: number): number {
  let d = data << 12;
  while (getBchDigit(d) - getBchDigit(G18) >= 0) {
    d ^= G18 << (getBchDigit(d) - getBchDigit(G18));
  }
  return (data << 12) | d;
}

function getMaskFn(pattern: number): (r: number, c: number) => boolean {
  switch (pattern) {
    case 0: return (i, j) => (i + j) % 2 === 0;
    case 1: return (i) => i % 2 === 0;
    case 2: return (_, j) => j % 3 === 0;
    case 3: return (i, j) => (i + j) % 3 === 0;
    case 4: return (i, j) => (Math.floor(i / 2) + Math.floor(j / 3)) % 2 === 0;
    case 5: return (i, j) => ((i * j) % 2) + ((i * j) % 3) === 0;
    case 6: return (i, j) => (((i * j) % 2) + ((i * j) % 3)) % 2 === 0;
    default: return (i, j) => (((i * j) % 3) + ((i + j) % 2)) % 2 === 0;
  }
}

function getRsBlocks(typeNum: number, level: EcLevel): { total: number; data: number }[] {
  const row = RS_BLOCK_TABLE[(typeNum - 1) * 4 + (level === 'L' ? 0 : level === 'M' ? 1 : level === 'Q' ? 2 : 3)];
  if (!row) throw new Error('URL is too long for QR code');
  const blocks: { total: number; data: number }[] = [];
  for (let i = 0; i < row.length; i += 3) {
    for (let j = 0; j < row[i]; j++) {
      blocks.push({ total: row[i + 1], data: row[i + 2] });
    }
  }
  return blocks;
}

function toUtf8Bytes(str: string): number[] {
  const encoder = new TextEncoder();
  return Array.from(encoder.encode(str));
}

function lenBits(typeNum: number): number {
  return typeNum < 10 ? 8 : 16;
}

class BitBuffer {
  buf: number[] = [];
  len = 0;
  put(num: number, length: number) {
    for (let i = 0; i < length; i++) {
      this.putBit(((num >>> (length - i - 1)) & 1) === 1);
    }
  }
  putBit(bit: boolean) {
    const idx = Math.floor(this.len / 8);
    if (this.buf.length <= idx) this.buf.push(0);
    if (bit) this.buf[idx] |= 0x80 >>> (this.len % 8);
    this.len++;
  }
}

function buildData(typeNum: number, level: EcLevel, bytes: number[]): number[] {
  const blocks = getRsBlocks(typeNum, level);
  const bb = new BitBuffer();
  bb.put(4, 4); // Byte mode
  bb.put(bytes.length, lenBits(typeNum));
  for (const b of bytes) bb.put(b, 8);

  const totalData = blocks.reduce((acc, b) => acc + b.data, 0);
  if (bb.len > totalData * 8) throw new Error('Overflow');
  if (bb.len + 4 <= totalData * 8) bb.put(0, 4);
  while (bb.len % 8 !== 0) bb.putBit(false);
  while (bb.buf.length < totalData) {
    bb.put(0xec, 8);
    if (bb.buf.length >= totalData) break;
    bb.put(0x11, 8);
  }

  let offset = 0;
  let maxDc = 0;
  let maxEc = 0;
  const dcdata: number[][] = [];
  const ecdata: number[][] = [];

  for (const block of blocks) {
    const dcCount = block.data;
    const ecCount = block.total - dcCount;
    maxDc = Math.max(maxDc, dcCount);
    maxEc = Math.max(maxEc, ecCount);
    const dc = new Array<number>(dcCount);
    for (let i = 0; i < dcCount; i++) dc[i] = 0xff & bb.buf[i + offset];
    offset += dcCount;
    dcdata.push(dc);

    const rsPoly = getEcPoly(ecCount);
    const rawPoly = new Poly(dc, rsPoly.len - 1);
    const modPoly = rawPoly.mod(rsPoly);
    const ec = new Array<number>(rsPoly.len - 1);
    for (let i = 0; i < ec.length; i++) {
      const modIdx = i + modPoly.len - ec.length;
      ec[i] = modIdx >= 0 ? modPoly.get(modIdx) : 0;
    }
    ecdata.push(ec);
  }

  const out: number[] = [];
  for (let i = 0; i < maxDc; i++) {
    for (let r = 0; r < blocks.length; r++) {
      if (i < dcdata[r].length) out.push(dcdata[r][i]);
    }
  }
  for (let i = 0; i < maxEc; i++) {
    for (let r = 0; r < blocks.length; r++) {
      if (i < ecdata[r].length) out.push(ecdata[r][i]);
    }
  }
  return out;
}

export interface QrMatrix {
  count: number;
  modules: boolean[][];
}

export function generateQrMatrix(text: string, level: EcLevel = 'M'): QrMatrix {
  const bytes = toUtf8Bytes(text);
  let typeNum = 1;
  for (; typeNum <= 20; typeNum++) {
    const blocks = getRsBlocks(typeNum, level);
    const totalData = blocks.reduce((acc, b) => acc + b.data, 0);
    const neededBits = 4 + lenBits(typeNum) + bytes.length * 8;
    if (neededBits <= totalData * 8) break;
  }
  if (typeNum > 20) throw new Error('Text too long for QR code');

  const count = typeNum * 4 + 17;
  const data = buildData(typeNum, level, bytes);

  const buildGrid = (maskPattern: number, test: boolean): (boolean | null)[][] => {
    const m: (boolean | null)[][] = Array.from({ length: count }, () => Array<boolean | null>(count).fill(null));
    const probe = (row: number, col: number) => {
      for (let r = -1; r <= 7; r++) {
        if (row + r < 0 || row + r >= count) continue;
        for (let c = -1; c <= 7; c++) {
          if (col + c < 0 || col + c >= count) continue;
          m[row + r][col + c] =
            (r >= 0 && r <= 6 && (c === 0 || c === 6)) ||
            (c >= 0 && c <= 6 && (r === 0 || r === 6)) ||
            (r >= 2 && r <= 4 && c >= 2 && c <= 4);
        }
      }
    };
    probe(0, 0);
    probe(count - 7, 0);
    probe(0, count - 7);

    const pos = PATTERN_POSITION_TABLE[typeNum - 1];
    for (const row of pos) {
      for (const col of pos) {
        if (m[row][col] !== null) continue;
        for (let r = -2; r <= 2; r++) {
          for (let c = -2; c <= 2; c++) {
            m[row + r][col + c] = r === -2 || r === 2 || c === -2 || c === 2 || (r === 0 && c === 0);
          }
        }
      }
    }

    for (let r = 8; r < count - 8; r++) if (m[r][6] === null) m[r][6] = r % 2 === 0;
    for (let c = 8; c < count - 8; c++) if (m[6][c] === null) m[6][c] = c % 2 === 0;

    const bits = getBchTypeInfo((EC_MAP[level] << 3) | maskPattern);
    for (let i = 0; i < 15; i++) {
      const mod = !test && ((bits >> i) & 1) === 1;
      if (i < 6) m[i][8] = mod;
      else if (i < 8) m[i + 1][8] = mod;
      else m[count - 15 + i][8] = mod;
    }
    for (let i = 0; i < 15; i++) {
      const mod = !test && ((bits >> i) & 1) === 1;
      if (i < 8) m[8][count - i - 1] = mod;
      else if (i < 9) m[8][15 - i] = mod;
      else m[8][15 - i - 1] = mod;
    }
    m[count - 8][8] = !test;

    if (typeNum >= 7) {
      const vbits = getBchTypeNumber(typeNum);
      for (let i = 0; i < 18; i++) {
        const mod = !test && ((vbits >> i) & 1) === 1;
        m[Math.floor(i / 3)][(i % 3) + count - 11] = mod;
        m[(i % 3) + count - 11][Math.floor(i / 3)] = mod;
      }
    }

    let inc = -1;
    let row = count - 1;
    let bitIdx = 7;
    let byteIdx = 0;
    const maskFn = getMaskFn(maskPattern);

    for (let col = count - 1; col > 0; col -= 2) {
      if (col === 6) col--;
      while (true) {
        for (let c = 0; c < 2; c++) {
          if (m[row][col - c] === null) {
            let dark = byteIdx < data.length && (((data[byteIdx] >>> bitIdx) & 1) === 1);
            if (maskFn(row, col - c)) dark = !dark;
            m[row][col - c] = dark;
            bitIdx--;
            if (bitIdx === -1) {
              byteIdx++;
              bitIdx = 7;
            }
          }
        }
        row += inc;
        if (row < 0 || row >= count) {
          row -= inc;
          inc = -inc;
          break;
        }
      }
    }
    return m;
  };

  let bestMask = 0;
  let bestScore = Infinity;
  for (let mask = 0; mask < 8; mask++) {
    const g = buildGrid(mask, true);
    let lost = 0;
    for (let r = 0; r < count; r++) {
      for (let c = 0; c < count; c++) {
        let same = 0;
        const dark = g[r][c];
        for (let dr = -1; dr <= 1; dr++) {
          for (let dc = -1; dc <= 1; dc++) {
            if ((dr === 0 && dc === 0) || r + dr < 0 || r + dr >= count || c + dc < 0 || c + dc >= count) continue;
            if (g[r + dr][c + dc] === dark) same++;
          }
        }
        if (same > 5) lost += 3 + same - 5;
      }
    }
    for (let r = 0; r < count - 1; r++) {
      for (let c = 0; c < count - 1; c++) {
        const sum = (g[r][c] ? 1 : 0) + (g[r + 1][c] ? 1 : 0) + (g[r][c + 1] ? 1 : 0) + (g[r + 1][c + 1] ? 1 : 0);
        if (sum === 0 || sum === 4) lost += 3;
      }
    }
    if (lost < bestScore) {
      bestScore = lost;
      bestMask = mask;
    }
  }

  const finalGrid = buildGrid(bestMask, false);
  return {
    count,
    modules: finalGrid.map((row) => row.map((cell) => Boolean(cell))),
  };
}

export function qrMatrixToSvg(matrix: QrMatrix, cellSize = 6, margin = 2): string {
  const pad = margin * cellSize;
  const size = matrix.count * cellSize + pad * 2;
  let d = '';
  for (let r = 0; r < matrix.count; r++) {
    for (let c = 0; c < matrix.count; c++) {
      if (matrix.modules[r][c]) {
        const x = c * cellSize + pad;
        const y = r * cellSize + pad;
        d += `M${x},${y}h${cellSize}v${cellSize}h-${cellSize}z`;
      }
    }
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${size} ${size}" role="img" aria-label="QR Code"><rect width="${size}" height="${size}" fill="#ffffff"/><path d="${d}" fill="#072e23"/></svg>`;
}
