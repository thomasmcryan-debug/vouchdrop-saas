// Zero-dependency standards-compliant QR Code (Model 2, ECC Level M, Byte mode, Versions 1-10)
// Renders crisp scannable SVG with 4-module quiet zone for counter standees and Member Pass code cards.
(function (root) {
  const EXP = new Uint8Array(512);
  const LOG = new Uint8Array(256);
  {
    let x = 1;
    for (let i = 0; i < 255; i += 1) {
      EXP[i] = x;
      LOG[x] = i;
      x <<= 1;
      if (x & 0x100) x ^= 0x11d;
    }
    for (let i = 255; i < 512; i += 1) EXP[i] = EXP[i - 255];
  }

  function gfMul(a, b) {
    return a === 0 || b === 0 ? 0 : EXP[LOG[a] + LOG[b]];
  }

  function rsGenerator(degree) {
    let poly = [1];
    for (let i = 0; i < degree; i += 1) {
      const next = new Array(poly.length + 1).fill(0);
      for (let j = 0; j < poly.length; j += 1) {
        next[j] ^= poly[j];
        next[j + 1] ^= gfMul(poly[j], EXP[i]);
      }
      poly = next;
    }
    return poly;
  }

  function rsEncode(data, ecLen) {
    const gen = rsGenerator(ecLen);
    const rem = new Uint8Array(data.length + ecLen);
    rem.set(data, 0);
    for (let i = 0; i < data.length; i += 1) {
      const factor = rem[i];
      if (factor !== 0) {
        for (let j = 0; j < gen.length; j += 1) {
          rem[i + j] ^= gfMul(gen[j], factor);
        }
      }
    }
    return rem.slice(data.length);
  }

  // Version specs for ECC Level M: [totalDataCodewords, ecPerBlock, [[numBlocks, dataPerBlock], ...], alignmentCenters]
  const SPECS_M = {
    1: [16, 10, [[1, 16]], []],
    2: [28, 16, [[1, 28]], [6, 18]],
    3: [44, 26, [[1, 44]], [6, 22]],
    4: [64, 18, [[2, 32]], [6, 26]],
    5: [86, 24, [[2, 43]], [6, 30]],
    6: [108, 16, [[4, 27]], [6, 34]],
    7: [124, 18, [[4, 31]], [6, 22, 38]],
    8: [154, 22, [[2, 38], [2, 39]], [6, 24, 42]],
    9: [182, 22, [[3, 36], [2, 37]], [6, 26, 46]],
    10: [216, 26, [[4, 43], [1, 44]], [6, 28, 50]]
  };

  function encodeUtf8(str) {
    if (typeof TextEncoder !== 'undefined') return new TextEncoder().encode(String(str || ''));
    const out = [];
    for (let i = 0; i < str.length; i += 1) {
      const c = str.charCodeAt(i);
      if (c < 0x80) out.push(c);
      else if (c < 0x800) out.push(0xc0 | (c >> 6), 0x80 | (c & 0x3f));
      else out.push(0xe0 | (c >> 12), 0x80 | ((c >> 6) & 0x3f), 0x80 | (c & 0x3f));
    }
    return new Uint8Array(out);
  }

  function pickVersion(byteLen) {
    for (let v = 1; v <= 10; v += 1) {
      const cap = SPECS_M[v][0];
      const headerBits = 4 + (v < 10 ? 8 : 16);
      if (Math.ceil((headerBits + byteLen * 8) / 8) <= cap) return v;
    }
    return 10;
  }

  function buildCodewords(bytes, version) {
    const [totalData, ecLen, groups] = SPECS_M[version];
    const bits = [];
    const pushBits = (val, len) => {
      for (let i = len - 1; i >= 0; i -= 1) bits.push((val >> i) & 1);
    };
    // Byte mode indicator (0100) + char count
    pushBits(0b0100, 4);
    const maxBytes = totalData - (version < 10 ? 2 : 3);
    const clipped = bytes.slice(0, maxBytes);
    pushBits(clipped.length, version < 10 ? 8 : 16);
    for (let i = 0; i < clipped.length; i += 1) pushBits(clipped[i], 8);
    // Terminator + pad to byte boundary
    const maxBits = totalData * 8;
    for (let i = 0; i < 4 && bits.length < maxBits; i += 1) bits.push(0);
    while (bits.length % 8 !== 0) bits.push(0);

    const data = [];
    for (let i = 0; i < bits.length; i += 8) {
      let b = 0;
      for (let j = 0; j < 8; j += 1) b = (b << 1) | bits[i + j];
      data.push(b);
    }
    const pads = [0xec, 0x11];
    let pIdx = 0;
    while (data.length < totalData) {
      data.push(pads[pIdx % 2]);
      pIdx += 1;
    }

    const dataBlocks = [];
    const ecBlocks = [];
    let offset = 0;
    for (const [count, len] of groups) {
      for (let i = 0; i < count; i += 1) {
        const blk = new Uint8Array(data.slice(offset, offset + len));
        offset += len;
        dataBlocks.push(blk);
        ecBlocks.push(rsEncode(blk, ecLen));
      }
    }

    const interleaved = [];
    const maxDataLen = Math.max(...dataBlocks.map((b) => b.length));
    for (let i = 0; i < maxDataLen; i += 1) {
      for (const blk of dataBlocks) if (i < blk.length) interleaved.push(blk[i]);
    }
    for (let i = 0; i < ecLen; i += 1) {
      for (const blk of ecBlocks) interleaved.push(blk[i]);
    }
    return interleaved;
  }

  function formatBits(mask) {
    // ECC Level M = 00
    const data = (0b00 << 3) | (mask & 7);
    let rem = data << 10;
    const poly = 0b10100110111;
    for (let i = 14; i >= 10; i -= 1) {
      if ((rem >> i) & 1) rem ^= poly << (i - 10);
    }
    return ((data << 10) | rem) ^ 0b101010000010010;
  }

  function versionBits(v) {
    let rem = v << 12;
    const poly = 0b1111100100101;
    for (let i = 17; i >= 12; i -= 1) {
      if ((rem >> i) & 1) rem ^= poly << (i - 12);
    }
    return (v << 12) | rem;
  }

  function makeMatrix(text) {
    const bytes = encodeUtf8(text);
    const version = pickVersion(bytes.length);
    const size = version * 4 + 17;
    const codewords = buildCodewords(bytes, version);

    const mod = Array.from({ length: size }, () => new Uint8Array(size));
    const isFunc = Array.from({ length: size }, () => new Uint8Array(size));

    const setFunc = (r, c, dark) => {
      if (r < 0 || c < 0 || r >= size || c >= size) return;
      mod[r][c] = dark ? 1 : 0;
      isFunc[r][c] = 1;
    };

    const drawFinder = (tr, tc) => {
      for (let dr = -1; dr <= 7; dr += 1) {
        for (let dc = -1; dc <= 7; dc += 1) {
          const r = tr + dr;
          const c = tc + dc;
          if (r < 0 || c < 0 || r >= size || c >= size) continue;
          const inOuter = dr >= 0 && dr <= 6 && dc >= 0 && dc <= 6;
          const dark =
            inOuter &&
            (dr === 0 || dr === 6 || dc === 0 || dc === 6 || (dr >= 2 && dr <= 4 && dc >= 2 && dc <= 4));
          setFunc(r, c, dark);
        }
      }
    };

    drawFinder(0, 0);
    drawFinder(0, size - 7);
    drawFinder(size - 7, 0);

    // Alignment patterns
    const centers = SPECS_M[version][3];
    for (const r of centers) {
      for (const c of centers) {
        if ((r === 6 && c === 6) || (r === 6 && c === size - 7) || (r === size - 7 && c === 6)) continue;
        for (let dr = -2; dr <= 2; dr += 1) {
          for (let dc = -2; dc <= 2; dc += 1) {
            const dark = Math.max(Math.abs(dr), Math.abs(dc)) !== 1;
            setFunc(r + dr, c + dc, dark);
          }
        }
      }
    }

    // Timing patterns
    for (let i = 8; i < size - 8; i += 1) {
      if (!isFunc[6][i]) setFunc(6, i, i % 2 === 0);
      if (!isFunc[i][6]) setFunc(i, 6, i % 2 === 0);
    }

    // Reserve format info + dark module
    for (let i = 0; i < 9; i += 1) {
      if (!isFunc[8][i]) setFunc(8, i, false);
      if (!isFunc[i][8]) setFunc(i, 8, false);
    }
    for (let i = 0; i < 8; i += 1) {
      setFunc(8, size - 1 - i, false);
      setFunc(size - 1 - i, 8, false);
    }
    setFunc(size - 8, 8, true);

    // Version info for v >= 7
    if (version >= 7) {
      const vb = versionBits(version);
      for (let i = 0; i < 18; i += 1) {
        const bit = Boolean((vb >> i) & 1);
        const a = Math.floor(i / 3);
        const b = size - 11 + (i % 3);
        setFunc(a, b, bit);
        setFunc(b, a, bit);
      }
    }

    // Place data bits in zigzag
    let bitIdx = 0;
    const totalBits = codewords.length * 8;
    let upward = true;
    for (let col = size - 1; col >= 1; col -= 2) {
      if (col === 6) col -= 1;
      for (let step = 0; step < size; step += 1) {
        const row = upward ? size - 1 - step : step;
        for (let dx = 0; dx < 2; dx += 1) {
          const c = col - dx;
          if (!isFunc[row][c]) {
            let bit = 0;
            if (bitIdx < totalBits) {
              bit = (codewords[bitIdx >> 3] >> (7 - (bitIdx & 7))) & 1;
              bitIdx += 1;
            }
            mod[row][c] = bit;
          }
        }
      }
      upward = !upward;
    }

    // Evaluate mask patterns 0..7 and select lowest penalty
    const maskConds = [
      (r, c) => (r + c) % 2 === 0,
      (r) => r % 2 === 0,
      (_r, c) => c % 3 === 0,
      (r, c) => (r + c) % 3 === 0,
      (r, c) => (Math.floor(r / 2) + Math.floor(c / 3)) % 2 === 0,
      (r, c) => ((r * c) % 2) + ((r * c) % 3) === 0,
      (r, c) => (((r * c) % 2) + ((r * c) % 3)) % 2 === 0,
      (r, c) => (((r + c) % 2) + ((r * c) % 3)) % 2 === 0
    ];

    function applyFormat(grid, m) {
      const fb = formatBits(m);
      const getBit = (i) => (fb >> i) & 1;
      for (let i = 0; i <= 5; i += 1) grid[8][i] = getBit(14 - i);
      grid[8][7] = getBit(8);
      grid[8][8] = getBit(7);
      grid[7][8] = getBit(6);
      for (let i = 0; i <= 5; i += 1) grid[5 - i][8] = getBit(5 - i);
      for (let i = 0; i < 8; i += 1) grid[8][size - 8 + i] = getBit(7 - i);
      for (let i = 0; i < 7; i += 1) grid[size - 7 + i][8] = getBit(14 - i);
    }

    function penaltyScore(grid) {
      let pen = 0;
      let darkCount = 0;
      for (let r = 0; r < size; r += 1) {
        let runR = 1;
        let runC = 1;
        for (let c = 0; c < size; c += 1) {
          if (grid[r][c]) darkCount += 1;
          if (c > 0) {
            if (grid[r][c] === grid[r][c - 1]) runR += 1;
            else {
              if (runR >= 5) pen += 3 + (runR - 5);
              runR = 1;
            }
            if (grid[c][r] === grid[c - 1][r]) runC += 1;
            else {
              if (runC >= 5) pen += 3 + (runC - 5);
              runC = 1;
            }
          }
          if (r < size - 1 && c < size - 1) {
            const v = grid[r][c];
            if (v === grid[r][c + 1] && v === grid[r + 1][c] && v === grid[r + 1][c + 1]) pen += 3;
          }
        }
        if (runR >= 5) pen += 3 + (runR - 5);
        if (runC >= 5) pen += 3 + (runC - 5);
      }
      const ratio = (darkCount * 100) / (size * size);
      pen += Math.floor(Math.abs(ratio - 50) / 5) * 10;
      return pen;
    }

    let bestGrid = null;
    let bestScore = Infinity;
    for (let m = 0; m < 8; m += 1) {
      const grid = mod.map((row) => new Uint8Array(row));
      const fn = maskConds[m];
      for (let r = 0; r < size; r += 1) {
        for (let c = 0; c < size; c += 1) {
          if (!isFunc[r][c] && fn(r, c)) grid[r][c] ^= 1;
        }
      }
      applyFormat(grid, m);
      const sc = penaltyScore(grid);
      if (sc < bestScore) {
        bestScore = sc;
        bestGrid = grid;
      }
    }

    return { size, grid: bestGrid };
  }

  function renderQrSvg(text, { sizePx = 180, fg = '#11211B', bg = '#FFFDF8', quiet = 4, label = 'QR Code' } = {}) {
    const { size, grid } = makeMatrix(String(text || 'https://vouchdrop.com'));
    const total = size + quiet * 2;
    let pathD = '';
    for (let r = 0; r < size; r += 1) {
      let c = 0;
      while (c < size) {
        if (grid[r][c]) {
          let run = 1;
          while (c + run < size && grid[r][c + run]) run += 1;
          pathD += `M${c + quiet},${r + quiet}h${run}v1h-${run}z`;
          c += run;
        } else {
          c += 1;
        }
      }
    }
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${total} ${total}" width="${sizePx}" height="${sizePx}" shape-rendering="crispEdges" role="img" aria-label="${String(label).replace(/"/g, '&quot;')}"><rect width="${total}" height="${total}" fill="${bg}"/><path d="${pathD}" fill="${fg}"/></svg>`;
  }

  const api = { makeMatrix, renderQrSvg };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (root) root.VouchDropQR = api;
})(typeof window !== 'undefined' ? window : globalThis);
