// Đổi icon HUD "_LINE" của game sang PNG cho trang Skin.
// Bỏ các file <mã>_LINE.DTX (lấy từ game) vào thư mục skin/HUD/LINE rồi chạy: node build-line.js
// (Cloudflare cũng tự chạy khi build nếu lệnh build có gọi file này.)
// Kết quả: <mã>_LINE.png cạnh file DTX + skin/HUD/LINE/index.js (bảng tra mã -> tên file, không phân biệt hoa/thường).
const fs = require('fs'), path = require('path'), zlib = require('zlib');
const DIR = path.join(__dirname, 'skin', 'HUD', 'LINE');

function c565(c) { return [((c >> 11) & 31) * 255 / 31 | 0, ((c >> 5) & 63) * 255 / 63 | 0, (c & 31) * 255 / 31 | 0] }
function decodeDXT(src, o, w, h, fmt) {
  const out = Buffer.alloc(w * h * 4), bs = fmt === 1 ? 8 : 16;
  for (let by = 0; by < h; by += 4) for (let bx = 0; bx < w; bx += 4) {
    let a = null;
    if (fmt === 3) { a = []; for (let i = 0; i < 8; i++) { const b = src[o + i]; a.push((b & 15) * 17, (b >> 4) * 17) } }
    else if (fmt === 5) {
      const a0 = src[o], a1 = src[o + 1], t = [a0, a1];
      if (a0 > a1) for (let i = 1; i < 7; i++) t.push(((7 - i) * a0 + i * a1) / 7 | 0); else { for (let i = 1; i < 5; i++) t.push(((5 - i) * a0 + i * a1) / 5 | 0); t.push(0, 255) }
      a = []; let bits = 0n; for (let i = 0; i < 6; i++) bits |= BigInt(src[o + 2 + i]) << BigInt(8 * i); for (let i = 0; i < 16; i++) a.push(t[Number((bits >> BigInt(3 * i)) & 7n)]);
    }
    const c = o + bs - 8, q0 = src[c] | src[c + 1] << 8, q1 = src[c + 2] | src[c + 3] << 8, C0 = c565(q0), C1 = c565(q1), pal = [C0, C1];
    if (q0 > q1 || fmt !== 1) pal.push(C0.map((v, i) => (2 * v + C1[i]) / 3 | 0), C0.map((v, i) => (v + 2 * C1[i]) / 3 | 0));
    else pal.push(C0.map((v, i) => (v + C1[i]) / 2 | 0), [0, 0, 0, -1]);
    const idx = (src[c + 4] | src[c + 5] << 8 | src[c + 6] << 16 | src[c + 7] << 24) >>> 0;
    for (let i = 0; i < 16; i++) {
      const x = bx + (i & 3), y = by + (i >> 2); if (x >= w || y >= h) continue;
      const col = pal[(idx >>> (2 * i)) & 3], q = (y * w + x) * 4;
      out[q] = col[0]; out[q + 1] = col[1]; out[q + 2] = col[2]; out[q + 3] = a ? a[i] : (col[3] === -1 ? 0 : 255);
    }
    o += bs;
  }
  return out;
}
function parseDTX(b) {
  const w = b.readUInt16LE(8), h = b.readUInt16LE(10), bpp = b[0x1a];
  if (bpp === 4 || bpp === 5 || bpp === 6) return { w, h, data: decodeDXT(b, 164, w, h, { 4: 1, 5: 3, 6: 5 }[bpp]) };
  if (bpp === 3) { const d = Buffer.alloc(w * h * 4); for (let i = 0; i < w * h; i++) { d[i * 4] = b[164 + i * 4 + 2]; d[i * 4 + 1] = b[164 + i * 4 + 1]; d[i * 4 + 2] = b[164 + i * 4]; d[i * 4 + 3] = b[164 + i * 4 + 3] } return { w, h, data: d } }
  throw new Error('DTX bpp=' + bpp + ' chưa hỗ trợ');
}
// cắt bỏ phần trong suốt thừa quanh icon
function trim(t) {
  let x0 = t.w, y0 = t.h, x1 = -1, y1 = -1;
  for (let y = 0; y < t.h; y++) for (let x = 0; x < t.w; x++) if (t.data[(y * t.w + x) * 4 + 3] > 8) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y }
  if (x1 < 0) return t;
  const w = x1 - x0 + 1, h = y1 - y0 + 1, d = Buffer.alloc(w * h * 4);
  for (let y = 0; y < h; y++) t.data.copy(d, y * w * 4, ((y + y0) * t.w + x0) * 4, ((y + y0) * t.w + x0 + w) * 4);
  return { w, h, data: d };
}
const CRC = (() => { const T = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; T[n] = c >>> 0 } return b => { let c = 0xffffffff; for (const x of b) c = T[(c ^ x) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0 } })();
function chunk(type, data) { const l = Buffer.alloc(4); l.writeUInt32BE(data.length); const td = Buffer.concat([Buffer.from(type), data]); const c = Buffer.alloc(4); c.writeUInt32BE(CRC(td)); return Buffer.concat([l, td, c]) }
// icon LINE của game lưu màu kiểu premultiplied (màu đã nhân với alpha, để cộng lên nền tối) => tách lại màu thật cho nền bất kỳ
function unpremultiply(t) {
  const d = t.data;
  for (let i = 0; i < d.length; i += 4) { const al = d[i + 3]; if (al > 0 && al < 255) for (let k = 0; k < 3; k++) d[i + k] = Math.min(255, Math.round(d[i + k] * 255 / al)) }
  return t;
}
// trong game icon nằm trên cảnh tối; trang Skin nền trắng => tô xám đậm phần BÊN TRONG viền (vùng không nối ra mép ảnh)
function fillInside(t) {
  const { w, h, data: d } = t, out = new Uint8Array(w * h), st = [];
  const open = i => d[i * 4 + 3] <= 40;
  for (let x = 0; x < w; x++) { st.push(x, (h - 1) * w + x) } for (let y = 0; y < h; y++) { st.push(y * w, y * w + w - 1) }
  while (st.length) { const i = st.pop(); if (out[i] || !open(i)) continue; out[i] = 1; const x = i % w, y = (i / w) | 0;
    if (x > 0) st.push(i - 1); if (x < w - 1) st.push(i + 1); if (y > 0) st.push(i - w); if (y < h - 1) st.push(i + w) }
  const BG = [38, 40, 44], BA = 235;
  for (let i = 0; i < w * h; i++) { if (out[i]) continue; const q = i * 4, a = d[q + 3] / 255, A = a + (BA / 255) * (1 - a);
    for (let k = 0; k < 3; k++) d[q + k] = Math.round((d[q + k] * a + BG[k] * (BA / 255) * (1 - a)) / A); d[q + 3] = Math.round(A * 255) }
  return t;
}
function png(t) {
  const raw = Buffer.alloc((t.w * 4 + 1) * t.h);
  for (let y = 0; y < t.h; y++) { raw[y * (t.w * 4 + 1)] = 0; t.data.copy(raw, y * (t.w * 4 + 1) + 1, y * t.w * 4, (y + 1) * t.w * 4) }
  const ih = Buffer.alloc(13); ih.writeUInt32BE(t.w, 0); ih.writeUInt32BE(t.h, 4); ih[8] = 8; ih[9] = 6;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ih), chunk('IDAT', zlib.deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0))]);
}

if (!fs.existsSync(DIR)) { console.log('Chưa có thư mục skin/HUD/LINE'); process.exit(0) }
let n = 0;
for (const f of fs.readdirSync(DIR)) {
  if (!/\.dtx$/i.test(f)) continue;
  const out = path.join(DIR, f.replace(/\.dtx$/i, '.png'));
  if (fs.existsSync(out) && fs.statSync(out).mtimeMs >= fs.statSync(path.join(DIR, f)).mtimeMs) continue;   // đã đổi rồi
  try { fs.writeFileSync(out, png(fillInside(unpremultiply(trim(parseDTX(fs.readFileSync(path.join(DIR, f)))))))); n++ } catch (e) { console.log('Lỗi ' + f + ': ' + e.message) }
}
// bảng tra: mã viết thường (bỏ đuôi _LINE) -> tên file PNG thật
const idx = {};
for (const f of fs.readdirSync(DIR)) { const m = f.match(/^(.*)_LINE\.png$/i); if (m) idx[m[1].toLowerCase()] = f }
fs.writeFileSync(path.join(DIR, 'index.js'), 'window.LINE_INDEX=' + JSON.stringify(idx) + ';');
console.log('Đổi ' + n + ' file DTX -> PNG; index.js: ' + Object.keys(idx).length + ' icon');
