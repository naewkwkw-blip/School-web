// สร้าง QR code เองในเครื่อง ไม่ต้องต่อเน็ต
// รองรับข้อความไม่เกิน 106 ไบต์ (เวอร์ชัน 1 ถึง 5 ระดับ L) ซึ่งพอสำหรับลิงก์ในวง Wi-Fi
const SPEC = [null, [19, 7], [34, 10], [55, 15], [80, 20], [108, 26]]; // [ไบต์ข้อมูล, ไบต์แก้ข้อผิดพลาด]
const MASKS = [(x, y) => (x + y) % 2, (x, y) => y % 2, x => x % 3, (x, y) => (x + y) % 3, (x, y) => (Math.floor(x / 3) + Math.floor(y / 2)) % 2,
  (x, y) => x * y % 2 + x * y % 3, (x, y) => (x * y % 2 + x * y % 3) % 2, (x, y) => ((x + y) % 2 + x * y % 3) % 2];

function mul(x, y) { let z = 0; for (let i = 7; i >= 0; i--) { z = (z << 1) ^ ((z >>> 7) * 0x11d); z ^= ((y >>> i) & 1) * x; } return z; }

function errorBytes(data, n) {
  const div = Array(n).fill(0); div[n - 1] = 1;
  for (let i = 0, root = 1; i < n; i++, root = mul(root, 2)) for (let j = 0; j < n; j++) { div[j] = mul(div[j], root); if (j + 1 < n) div[j] ^= div[j + 1]; }
  const rem = Array(n).fill(0);
  for (const b of data) { const f = b ^ rem.shift(); rem.push(0); div.forEach((c, i) => { rem[i] ^= mul(c, f); }); }
  return rem;
}

export function qrMatrix(text) {
  const bytes = new TextEncoder().encode(text), v = SPEC.findIndex((s, i) => i && s[0] - 2 >= bytes.length);
  if (v < 1) throw new Error('ลิงก์ยาวเกินกว่าจะทำ QR ได้');
  const [nData, nErr] = SPEC[v], bits = [];
  const put = (val, n) => { for (let i = n - 1; i >= 0; i--) bits.push((val >> i) & 1); };
  put(4, 4); put(bytes.length, 8); bytes.forEach(b => put(b, 8)); put(0, 4);
  const data = [];
  for (let i = 0; i < bits.length; i += 8) data.push(parseInt(bits.slice(i, i + 8).join(''), 2));
  for (let pad = 0xec; data.length < nData; pad ^= 0xfd) data.push(pad);
  const all = [...data, ...errorBytes(data, nErr)];

  const size = 17 + 4 * v, grid = Array.from({ length: size }, () => Array(size).fill(0)), fixed = grid.map(r => r.map(() => false));
  const set = (x, y, on) => { if (x >= 0 && y >= 0 && x < size && y < size) { grid[y][x] = on ? 1 : 0; fixed[y][x] = true; } };
  for (let i = 0; i < size; i++) { set(6, i, i % 2 === 0); set(i, 6, i % 2 === 0); }
  for (const [cx, cy] of [[3, 3], [size - 4, 3], [3, size - 4]])
    for (let dy = -4; dy <= 4; dy++) for (let dx = -4; dx <= 4; dx++) { const d = Math.max(Math.abs(dx), Math.abs(dy)); set(cx + dx, cy + dy, d !== 2 && d !== 4); }
  if (v > 1) for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) set(size - 7 + dx, size - 7 + dy, Math.max(Math.abs(dx), Math.abs(dy)) !== 1);
  const format = mask => {
    const d = 1 << 3 | mask; let rem = d;
    for (let i = 0; i < 10; i++) rem = (rem << 1) ^ ((rem >>> 9) * 0x537);
    const f = (d << 10 | rem) ^ 0x5412, bit = i => (f >>> i) & 1;
    for (let i = 0; i < 6; i++) set(8, i, bit(i));
    set(8, 7, bit(6)); set(8, 8, bit(7)); set(7, 8, bit(8));
    for (let i = 9; i < 15; i++) set(14 - i, 8, bit(i));
    for (let i = 0; i < 8; i++) set(size - 1 - i, 8, bit(i));
    for (let i = 8; i < 15; i++) set(8, size - 15 + i, bit(i));
    set(8, size - 8, 1);
  };
  format(0);
  let n = 0;
  for (let right = size - 1; right >= 1; right -= 2) {
    if (right === 6) right = 5;
    for (let k = 0; k < size; k++) for (let j = 0; j < 2; j++) {
      const x = right - j, y = ((right + 1) & 2) === 0 ? size - 1 - k : k;
      if (!fixed[y][x]) { grid[y][x] = n < all.length * 8 ? (all[n >> 3] >>> (7 - (n & 7))) & 1 : 0; n++; }
    }
  }
  // เลือกลายที่สแกนง่ายที่สุด: แถวสีเดียวกันยาวน้อย ก้อนทึบน้อย ดำขาวใกล้ครึ่งต่อครึ่ง
  let best = null;
  MASKS.forEach((fn, mask) => {
    format(mask);
    const g = grid.map((r, y) => r.map((c, x) => fixed[y][x] ? c : c ^ (fn(x, y) === 0 ? 1 : 0)));
    let score = 0, dark = 0;
    for (const lines of [g, g[0].map((_, x) => g.map(r => r[x]))]) for (const line of lines) {
      let len = 0, prev = -1;
      for (const c of [...line, -1]) { if (c === prev) len++; else { if (len >= 5) score += len - 2; len = 1; prev = c; } }
      const s = line.join('');
      for (const p of ['10111010000', '00001011101']) for (let i = s.indexOf(p); i >= 0; i = s.indexOf(p, i + 1)) score += 40;
    }
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) { dark += g[y][x]; if (x && y && g[y][x] === g[y - 1][x] && g[y][x] === g[y][x - 1] && g[y][x] === g[y - 1][x - 1]) score += 3; }
    score += Math.floor(Math.abs(dark / size / size - .5) * 20) * 10;
    if (!best || score < best.score) best = { score, g };
  });
  return best.g;
}

export function qrSvg(text) {
  const g = qrMatrix(text), n = g.length + 8;
  const path = g.map((r, y) => r.map((c, x) => c ? `M${x + 4} ${y + 4}h1v1h-1z` : '').join('')).join('');
  return `<svg viewBox="0 0 ${n} ${n}" role="img" aria-label="QR code เข้าเกมเจอบั๊ก กดเลย!" shape-rendering="crispEdges"><path fill="#fff" d="M0 0h${n}v${n}H0z"/><path fill="#071c43" d="${path}"/></svg>`;
}
