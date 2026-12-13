/**
 * Pure-JS ISO/IEC 18004 QR Code Matrix Generator (Byte mode, ECC Level M, Versions 1–10)
 * Produces deterministic, camera-scannable QR matrices and crisp SVG markup with zero external dependencies.
 */

const GF_EXP = new Uint8Array(512);
const GF_LOG = new Uint8Array(256);
(() => {
  let x = 1;
  for (let i = 0; i < 255; i++) {
    GF_EXP[i] = x;
    GF_LOG[x] = i;
    x <<= 1;
    if (x & 0x100) x ^= 0x11d;
  }
  for (let i = 255; i < 512; i++) {
    GF_EXP[i] = GF_EXP[i - 255];
  }
})();

function gfMul(a, b) {
  if (a === 0 || b === 0) return 0;
  return GF_EXP[GF_LOG[a] + GF_LOG[b]];
}

function buildRsGenerator(ecCount) {
  let poly = [1];
  for (let i = 0; i < ecCount; i++) {
    const next = new Array(poly.length + 1).fill(0);
    const factor = GF_EXP[i];
    for (let j = 0; j < poly.length; j++) {
      next[j] ^= poly[j];
      next[j + 1] ^= gfMul(poly[j], factor);
    }
    poly = next;
  }
  return poly;
}

function computeRsEcc(data, ecCount) {
  const gen = buildRsGenerator(ecCount);
  const res = new Uint8Array(ecCount);
  for (let i = 0; i < data.length; i++) {
    const factor = data[i] ^ res[0];
    res.copyWithin(0, 1);
    res[ecCount - 1] = 0;
    if (factor !== 0) {
      for (let j = 0; j < ecCount; j++) {
        res[j] ^= gfMul(gen[j + 1], factor);
      }
    }
  }
  return res;
}

// ISO/IEC 18004 Version 1..10 tables for ECC Level M
// blocks: array of [count, dataCodewordsPerBlock, eccCodewordsPerBlock]
const QR_VERSIONS_M = [
  { version: 1, align: [], blocks: [[1, 16, 10]] },
  { version: 2, align: [6, 18], blocks: [[1, 28, 16]] },
  { version: 3, align: [6, 22], blocks: [[1, 44, 26]] },
  { version: 4, align: [6, 26], blocks: [[2, 32, 18]] },
  { version: 5, align: [6, 30], blocks: [[2, 43, 24]] },
  { version: 6, align: [6, 34], blocks: [[4, 27, 16]] },
  { version: 7, align: [6, 22, 38], blocks: [[4, 31, 18]] },
  { version: 8, align: [6, 24, 42], blocks: [[2, 38, 22], [2, 39, 22]] },
  { version: 9, align: [6, 26, 46], blocks: [[3, 36, 22], [2, 37, 22]] },
  { version: 10, align: [6, 28, 50], blocks: [[4, 43, 26], [1, 44, 26]] },
];

function getTotalDataCodewords(spec) {
  return spec.blocks.reduce((sum, [cnt, dataLen]) => sum + cnt * dataLen, 0);
}

function encodeDataCodewords(bytes, spec) {
  const totalData = getTotalDataCodewords(spec);
  const countBits = spec.version >= 10 ? 16 : 8;
  const bits = [];

  const pushBits = (val, len) => {
    for (let i = len - 1; i >= 0; i--) {
      bits.push((val >>> i) & 1);
    }
  };

  // Mode: Byte (0100) + Character Count + Payload
  pushBits(0b0100, 4);
  pushBits(bytes.length, countBits);
  for (let i = 0; i < bytes.length; i++) {
    pushBits(bytes[i], 8);
  }

  // Terminator (up to 4 zero bits)
  const totalDataBits = totalData * 8;
  const termLen = Math.min(4, totalDataBits - bits.length);
  pushBits(0, termLen);

  // Pad to byte boundary
  while (bits.length % 8 !== 0) {
    bits.push(0);
  }

  const codewords = new Uint8Array(totalData);
  for (let i = 0; i < bits.length / 8; i++) {
    let b = 0;
    for (let j = 0; j < 8; j++) {
      b = (b << 1) | bits[i * 8 + j];
    }
    codewords[i] = b;
  }

  // Pad bytes alternating 0xEC, 0x11
  const padBytes = [0xec, 0x11];
  let padIdx = 0;
  for (let i = bits.length / 8; i < totalData; i++) {
    codewords[i] = padBytes[padIdx % 2];
    padIdx += 1;
  }

  return codewords;
}

function interleaveCodewords(dataCodewords, spec) {
  const dataBlocks = [];
  const eccBlocks = [];
  let offset = 0;
  let maxDataLen = 0;
  let eccLen = 0;

  for (const [count, dataLen, ecCount] of spec.blocks) {
    eccLen = ecCount;
    maxDataLen = Math.max(maxDataLen, dataLen);
    for (let i = 0; i < count; i++) {
      const slice = dataCodewords.slice(offset, offset + dataLen);
      offset += dataLen;
      dataBlocks.push(slice);
      eccBlocks.push(computeRsEcc(slice, ecCount));
    }
  }

  const out = [];
  for (let col = 0; col < maxDataLen; col++) {
    for (let b = 0; b < dataBlocks.length; b++) {
      if (col < dataBlocks[b].length) {
        out.push(dataBlocks[b][col]);
      }
    }
  }
  for (let col = 0; col < eccLen; col++) {
    for (let b = 0; b < eccBlocks.length; b++) {
      out.push(eccBlocks[b][col]);
    }
  }
  return new Uint8Array(out);
}

function createEmptyGrid(size) {
  return {
    size,
    modules: Array.from({ length: size }, () => new Uint8Array(size)),
    isFunc: Array.from({ length: size }, () => new Uint8Array(size)),
  };
}

function setModule(grid, r, c, dark, isFunction = true) {
  if (r < 0 || c < 0 || r >= grid.size || c >= grid.size) return;
  grid.modules[r][c] = dark ? 1 : 0;
  if (isFunction) grid.isFunc[r][c] = 1;
}

function drawFinderPattern(grid, topRow, leftCol) {
  for (let r = -1; r <= 7; r++) {
    for (let c = -1; c <= 7; c++) {
      const gr = topRow + r;
      const gc = leftCol + c;
      if (gr < 0 || gc < 0 || gr >= grid.size || gc >= grid.size) continue;
      const inOuter = r >= 0 && r <= 6 && c >= 0 && c <= 6;
      const onBorder = r === 0 || r === 6 || c === 0 || c === 6;
      const inCore = r >= 2 && r <= 4 && c >= 2 && c <= 4;
      setModule(grid, gr, gc, inOuter && (onBorder || inCore), true);
    }
  }
}

function drawAlignmentPattern(grid, centerRow, centerCol) {
  for (let r = -2; r <= 2; r++) {
    for (let c = -2; c <= 2; c++) {
      const dark = Math.abs(r) === 2 || Math.abs(c) === 2 || (r === 0 && c === 0);
      setModule(grid, centerRow + r, centerCol + c, dark, true);
    }
  }
}

function drawFunctionPatterns(grid, spec) {
  const { size } = grid;
  drawFinderPattern(grid, 0, 0);
  drawFinderPattern(grid, 0, size - 7);
  drawFinderPattern(grid, size - 7, 0);

  // Timing patterns
  for (let i = 8; i < size - 8; i++) {
    const dark = i % 2 === 0;
    if (!grid.isFunc[6][i]) setModule(grid, 6, i, dark, true);
    if (!grid.isFunc[i][6]) setModule(grid, i, 6, dark, true);
  }

  // Alignment patterns
  const pos = spec.align;
  for (let i = 0; i < pos.length; i++) {
    for (let j = 0; j < pos.length; j++) {
      const r = pos[i];
      const c = pos[j];
      if ((i === 0 && j === 0) || (i === 0 && j === pos.length - 1) || (i === pos.length - 1 && j === 0)) {
        continue;
      }
      drawAlignmentPattern(grid, r, c);
    }
  }

  // Dark module + reserve format info areas
  setModule(grid, size - 8, 8, true, true);
  for (let i = 0; i < 9; i++) {
    if (i !== 6) {
      setModule(grid, 8, i, false, true);
      setModule(grid, i, 8, false, true);
    }
  }
  for (let i = 0; i < 8; i++) {
    setModule(grid, 8, size - 1 - i, false, true);
    if (i < 7) {
      setModule(grid, size - 1 - i, 8, false, true);
    }
  }

  // Reserve and write Version info for Version 7..10
  if (spec.version >= 7) {
    let rem = spec.version;
    for (let i = 0; i < 12; i++) {
      rem = (rem << 1) ^ ((rem >>> 11) * 0x1f25);
    }
    const bits = (spec.version << 12) | rem;
    for (let i = 0; i < 18; i++) {
      const dark = Boolean((bits >>> i) & 1);
      const a = size - 11 + (i % 3);
      const b = Math.floor(i / 3);
      setModule(grid, a, b, dark, true);
      setModule(grid, b, a, dark, true);
    }
  }
}

function drawFormatInfo(grid, maskPattern) {
  // ECC M = 00
  const data = (0b00 << 3) | maskPattern;
  let rem = data;
  for (let i = 0; i < 10; i++) {
    rem = (rem << 1) ^ ((rem >>> 9) * 0x537);
  }
  const bits = ((data << 10) | rem) ^ 0x5412;
  const { size } = grid;

  for (let i = 0; i < 15; i++) {
    const dark = Boolean((bits >>> i) & 1);
    // Vertical copy (left) + Top-right horizontal copy
    if (i < 6) {
      grid.modules[i][8] = dark ? 1 : 0;
    } else if (i < 8) {
      grid.modules[i + 1][8] = dark ? 1 : 0;
    } else {
      grid.modules[size - 15 + i][8] = dark ? 1 : 0;
    }

    if (i < 8) {
      grid.modules[8][size - 1 - i] = dark ? 1 : 0;
    } else if (i < 9) {
      grid.modules[8][15 - i] = dark ? 1 : 0;
    } else {
      grid.modules[8][14 - i] = dark ? 1 : 0;
    }
  }
}

function placeDataAndMask(grid, fullCodewords, maskPattern) {
  const { size } = grid;
  const isMasked = (r, c) => {
    switch (maskPattern) {
      case 0: return (r + c) % 2 === 0;
      case 1: return r % 2 === 0;
      case 2: return c % 3 === 0;
      case 3: return (r + c) % 3 === 0;
      case 4: return (Math.floor(r / 2) + Math.floor(c / 3)) % 2 === 0;
      case 5: return ((r * c) % 2) + ((r * c) % 3) === 0;
      case 6: return (((r * c) % 2) + ((r * c) % 3)) % 2 === 0;
      case 7: return (((r + c) % 2) + ((r * c) % 3)) % 2 === 0;
      default: return false;
    }
  };

  let bitIndex = 0;
  const totalBits = fullCodewords.length * 8;
  for (let right = size - 1; right >= 1; right -= 2) {
    if (right === 6) right = 5;
    for (let vert = 0; vert < size; vert++) {
      for (let j = 0; j < 2; j++) {
        const col = right - j;
        const upward = ((right + 1) & 2) === 0;
        const row = upward ? size - 1 - vert : vert;
        if (grid.isFunc[row][col]) continue;
        let dark = false;
        if (bitIndex < totalBits) {
          const byteVal = fullCodewords[bitIndex >>> 3];
          dark = Boolean((byteVal >>> (7 - (bitIndex & 7))) & 1);
          bitIndex += 1;
        }
        if (isMasked(row, col)) dark = !dark;
        grid.modules[row][col] = dark ? 1 : 0;
      }
    }
  }
}

function computePenalty(modules) {
  const size = modules.length;
  let penalty = 0;

  // N1: 5+ adjacent same-color modules in row/col
  for (let r = 0; r < size; r++) {
    let runColor = -1;
    let runLen = 0;
    for (let c = 0; c < size; c++) {
      const val = modules[r][c];
      if (val === runColor) {
        runLen += 1;
        if (runLen === 5) penalty += 3;
        else if (runLen > 5) penalty += 1;
      } else {
        runColor = val;
        runLen = 1;
      }
    }
  }
  for (let c = 0; c < size; c++) {
    let runColor = -1;
    let runLen = 0;
    for (let r = 0; r < size; r++) {
      const val = modules[r][c];
      if (val === runColor) {
        runLen += 1;
        if (runLen === 5) penalty += 3;
        else if (runLen > 5) penalty += 1;
      } else {
        runColor = val;
        runLen = 1;
      }
    }
  }

  // N2: 2x2 blocks of same color
  for (let r = 0; r < size - 1; r++) {
    for (let c = 0; c < size - 1; c++) {
      const v = modules[r][c];
      if (v === modules[r][c + 1] && v === modules[r + 1][c] && v === modules[r + 1][c + 1]) {
        penalty += 3;
      }
    }
  }

  // N3: 1:1:3:1:1 finder-like patterns in rows & columns
  const countFinderRuns = (line) => {
    let n3 = 0;
    for (let i = 0; i <= line.length - 7; i++) {
      if (
        line[i] === 1 &&
        line[i + 1] === 0 &&
        line[i + 2] === 1 &&
        line[i + 3] === 1 &&
        line[i + 4] === 1 &&
        line[i + 5] === 0 &&
        line[i + 6] === 1
      ) {
        const leftClear = i >= 4 && !line[i - 1] && !line[i - 2] && !line[i - 3] && !line[i - 4];
        const rightClear =
          i + 10 < line.length && !line[i + 7] && !line[i + 8] && !line[i + 9] && !line[i + 10];
        if (leftClear || rightClear) n3 += 40;
      }
    }
    return n3;
  };
  for (let r = 0; r < size; r++) {
    penalty += countFinderRuns(modules[r]);
  }
  for (let c = 0; c < size; c++) {
    const col = [];
    for (let r = 0; r < size; r++) col.push(modules[r][c]);
    penalty += countFinderRuns(col);
  }

  // N4: dark ratio balance
  let darkCount = 0;
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      darkCount += modules[r][c];
    }
  }
  const total = size * size;
  const pct = (darkCount * 100) / total;
  const steps = Math.floor(Math.abs(pct - 50) / 5);
  penalty += steps * 10;

  return penalty;
}

/**
 * Generates a scannable QR Code boolean matrix (`0 | 1`) for any UTF-8 string up to ~213 bytes.
 * @param {string} text
 * @returns {{ size: number, version: number, modules: number[][] }}
 */
export function generateQrMatrix(text) {
  const input = String(text || '');
  const encoder = new TextEncoder();
  const bytes = encoder.encode(input);

  const spec = QR_VERSIONS_M.find((candidate) => {
    const headerBits = candidate.version >= 10 ? 20 : 12;
    const capacityBytes = Math.floor((getTotalDataCodewords(candidate) * 8 - headerBits) / 8);
    return bytes.length <= capacityBytes;
  }) || QR_VERSIONS_M[QR_VERSIONS_M.length - 1];

  const truncatedBytes = bytes.slice(
    0,
    Math.floor((getTotalDataCodewords(spec) * 8 - (spec.version >= 10 ? 20 : 12)) / 8),
  );
  const dataCodewords = encodeDataCodewords(truncatedBytes, spec);
  const fullCodewords = interleaveCodewords(dataCodewords, spec);
  const size = spec.version * 4 + 17;

  let bestMask = 0;
  let bestPenalty = Infinity;
  let bestModules = null;

  for (let mask = 0; mask < 8; mask++) {
    const grid = createEmptyGrid(size);
    drawFunctionPatterns(grid, spec);
    placeDataAndMask(grid, fullCodewords, mask);
    drawFormatInfo(grid, mask);
    const penalty = computePenalty(grid.modules);
    if (penalty < bestPenalty) {
      bestPenalty = penalty;
      bestMask = mask;
      bestModules = grid.modules.map((row) => Array.from(row));
    }
  }

  return {
    size,
    version: spec.version,
    mask: bestMask,
    modules: bestModules,
  };
}

/**
 * Builds a single combined SVG path `d` attribute for all dark QR modules.
 */
export function qrMatrixToSvgPath(modules) {
  let d = '';
  for (let r = 0; r < modules.length; r++) {
    const row = modules[r];
    for (let c = 0; c < row.length; c++) {
      if (row[c]) {
        d += `M${c},${r}h1v1h-1z`;
      }
    }
  }
  return d;
}

/**
 * Generates an SVG string with quiet zone (`margin` modules) suitable for img/print embedding.
 */
export function buildQrSvgString(text, { margin = 4, fg = '#0F172A', bg = '#FFFFFF' } = {}) {
  const { size, modules } = generateQrMatrix(text);
  const viewSize = size + margin * 2;
  const path = qrMatrixToSvgPath(modules);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${viewSize} ${viewSize}" shape-rendering="crispEdges"><rect width="${viewSize}" height="${viewSize}" fill="${bg}"/><path d="${path}" transform="translate(${margin},${margin})" fill="${fg}"/></svg>`;
}

/**
 * Exports a high-resolution branded QR Code PNG (1024x1240) directly to the user's downloads.
 */
export async function downloadPortfolioQrPng({ url, doctorName, clinicName, slug }) {
  const { size, modules } = generateQrMatrix(url);
  const canvas = document.createElement('canvas');
  const W = 1024;
  const H = 1220;
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');

  // Crisp light card background
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, W, H);

  // Subtle top accent bar
  ctx.fillStyle = '#2589F5';
  ctx.fillRect(0, 0, W, 18);

  // Doctor Header
  ctx.fillStyle = '#0F172A';
  ctx.textAlign = 'center';
  ctx.font = 'bold 42px system-ui, -apple-system, sans-serif';
  ctx.fillText(String(doctorName || 'Clinical Portfolio').slice(0, 42), W / 2, 110);

  if (clinicName) {
    ctx.fillStyle = '#475569';
    ctx.font = '600 26px system-ui, -apple-system, sans-serif';
    ctx.fillText(String(clinicName).slice(0, 52), W / 2, 158);
  }

  // QR Container Card
  const cardSize = 720;
  const cardX = (W - cardSize) / 2;
  const cardY = 210;
  ctx.fillStyle = '#F8FAFC';
  ctx.strokeStyle = '#E2E8F0';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.roundRect(cardX, cardY, cardSize, cardSize, 36);
  ctx.fill();
  ctx.stroke();

  // Render crisp QR modules
  const quietPx = 56;
  const qrDrawArea = cardSize - quietPx * 2;
  const cell = qrDrawArea / size;
  const startX = cardX + quietPx;
  const startY = cardY + quietPx;

  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(startX - 18, startY - 18, qrDrawArea + 36, qrDrawArea + 36);

  ctx.fillStyle = '#0F172A';
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      if (modules[r][c]) {
        ctx.fillRect(
          Math.floor(startX + c * cell),
          Math.floor(startY + r * cell),
          Math.ceil(cell),
          Math.ceil(cell),
        );
      }
    }
  }

  // URL & Scan label
  ctx.fillStyle = '#2589F5';
  ctx.font = 'bold 26px system-ui, -apple-system, sans-serif';
  ctx.fillText(url.replace(/^https?:\/\//, '').slice(0, 55), W / 2, 1020);

  ctx.fillStyle = '#64748B';
  ctx.font = '600 22px system-ui, -apple-system, sans-serif';
  ctx.fillText('SCAN WITH CAMERA TO VIEW CLINICAL PORTFOLIO', W / 2, 1072);

  // Subtle bottom mark
  ctx.fillStyle = '#94A3B8';
  ctx.font = 'bold 18px system-ui, -apple-system, sans-serif';
  ctx.fillText('DENTSTORY · VERIFIED PORTFOLIO', W / 2, 1155);

  const link = document.createElement('a');
  link.download = `${(slug || 'dentstory-portfolio').replace(/[^a-zA-Z0-9_-]/g, '-')}-qr.png`;
  link.href = canvas.toDataURL('image/png');
  link.click();
}
