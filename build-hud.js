// Tạo icon HUD (góc dưới-phải trong game) cho trang Skin từ <mã>_BG.DTX + <mã>_LINE.DTX trong skin/HUD/AMMOICON_* (cần giữ _BG).
// Chạy trên máy: bấm "TAO ICON HUD.bat" (hoặc: node build-hud.js). Kết quả: skin/HUD/ICON/<mã>.png + skin/HUD/ICON/index.js
(function(){
const fs = require('fs'), path = require('path'), zlib = require('zlib');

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
function png(t) {
  const raw = Buffer.alloc((t.w * 4 + 1) * t.h);
  for (let y = 0; y < t.h; y++) { raw[y * (t.w * 4 + 1)] = 0; t.data.copy(raw, y * (t.w * 4 + 1) + 1, y * t.w * 4, (y + 1) * t.w * 4) }
  const ih = Buffer.alloc(13); ih.writeUInt32BE(t.w, 0); ih.writeUInt32BE(t.h, 4); ih[8] = 8; ih[9] = 6;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ih), chunk('IDAT', zlib.deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0))]);
}


// ===== Ghép icon HUD của game: <mã>_BG (thân súng) + <mã>_LINE (nét chi tiết) -> skin/HUD/ICON/<mã>.png =====
// _LINE lưu màu kiểu premultiplied (màu đã nhân alpha) -> tách lại; _BG là màu thường. Giữ nguyên kích thước gốc, chỉ cắt viền trong suốt.
function over(top, bot) {   // top, bot: Float RGBA 0..1 (màu thường)
  const o = new Float32Array(bot.length);
  for (let i = 0; i < o.length; i += 4) {
    const ta = top[i + 3], ba = bot[i + 3], a = ta + ba * (1 - ta);
    for (let k = 0; k < 3; k++) o[i + k] = a > 0 ? (top[i + k] * ta + bot[i + k] * ba * (1 - ta)) / a : 0;
    o[i + 3] = a;
  }
  return o;
}
function toF(t, premul) {
  const d = t.data, f = new Float32Array(d.length);
  for (let i = 0; i < d.length; i += 4) {
    const a = d[i + 3] / 255; f[i + 3] = a;
    for (let k = 0; k < 3; k++) f[i + k] = premul ? (a > 0 ? Math.min(1, d[i + k] / 255 / a) : 0) : d[i + k] / 255;
  }
  return f;
}
function compose(bgT, lnT) {
  const w = (bgT || lnT).w, h = (bgT || lnT).h, n = w * h * 4;
  const bg = bgT && bgT.w === w && bgT.h === h ? toF(bgT, false) : new Float32Array(n);
  const ln = lnT && lnT.w === w && lnT.h === h ? toF(lnT, true) : new Float32Array(n);
  const f = over(ln, bg), data = Buffer.alloc(n);
  for (let i = 0; i < n; i++) data[i] = Math.round(Math.max(0, Math.min(1, f[i])) * 255);
  return { w, h, data };
}

// Tạo icon cho cả trang Skin (skin/HUD/AMMOICON_*) và trang Weapon (weapon/HUD/AMMOICON_*)
function run(page) {
  const HUD = path.join(__dirname, page, 'HUD'), OUT = path.join(HUD, 'ICON');
  if (!fs.existsSync(HUD)) { console.log('Chưa có thư mục ' + page + '/HUD'); return }
  // ưu tiên: AMMOICON_WORLD, rồi China, Vietnam, West, Brazil, Philippines; cùng khu vực thì số thư mục lớn (mới hơn) trước
  const ORD = ['WORLD', 'CN', 'VN', 'WL', 'WE', 'BR', 'PH'];   // AMMOICON_WORLD (bạn tự gom) luôn được ưu tiên nhất
  const dirs = fs.readdirSync(HUD).filter(d => /^AMMOICON_/i.test(d) && fs.statSync(path.join(HUD, d)).isDirectory())
    .sort((a, b) => { const A = a.match(/^AMMOICON_([A-Z]+)(\d*)/i) || [], B = b.match(/^AMMOICON_([A-Z]+)(\d*)/i) || [];
      const x = ORD.indexOf((A[1] || '').toUpperCase()), y = ORD.indexOf((B[1] || '').toUpperCase());
      return ((x < 0 ? 99 : x) - (y < 0 ? 99 : y)) || ((+B[2] || 0) - (+A[2] || 0)) });
  const pick = {};   // mã viết thường -> {code, dir, bg, line}
  for (const d of dirs) {
    for (const f of fs.readdirSync(path.join(HUD, d))) {
      const m = f.match(/^(.+?)_(BG|LINE)\.dtx$/i); if (!m) continue;
      const k = m[1].toLowerCase();
      if (pick[k] && pick[k].dir !== d) continue;   // đã có ở thư mục ưu tiên hơn
      const p = pick[k] || (pick[k] = { code: m[1], dir: d });
      p[m[2].toLowerCase() === 'bg' ? 'bg' : 'line'] = path.join(HUD, d, f);
    }
  }
  // tên lệch nhau (vd AK47_RedRifleBeast_BG + AK47_RedRifleBeast_FL_LINE): LINE thiếu BG thì mượn BG của mã ngắn hơn cùng thư mục
  for (const [k, p] of Object.entries(pick)) {
    if (!p.line || p.bg) continue;
    let c = k; while (c.lastIndexOf('_') > 0) { c = c.slice(0, c.lastIndexOf('_')); const q = pick[c]; if (q && q.bg && q.dir === p.dir) { p.bg = q.bg; if (!q.line) q.alias = k; break } }
  }
  if (!dirs.length) { console.log('[' + page + '] Không có thư mục AMMOICON_* -> giữ nguyên ICON cũ'); return }   // trên Cloudflare không có DTX: không ghi đè index.js
  if (!fs.existsSync(OUT)) fs.mkdirSync(OUT, { recursive: true });
  let made = 0, skip = 0, bad = 0;
  const SIGF = path.join(OUT, '.src.json'), NSIG = {};let SIG = {};try { SIG = JSON.parse(fs.readFileSync(SIGF, 'utf8')) } catch (e) {}
  const idx = {}, safe = s => s.replace(/[^\w.\-]+/g, '_');
  for (const [k, p] of Object.entries(pick)) {
    if (!p.line) continue;   // không có nét LINE => bỏ
    const name = safe(p.code) + '.png', out = path.join(OUT, name);
    idx[k] = name;
    // "dấu vân tay" của file nguồn (đường dẫn + dung lượng + ngày sửa): thay file DTX khác (kể cả file chép vào có ngày cũ hơn) -> tạo lại
    const sig = [p.bg, p.line, __filename].filter(Boolean).map(f => { const st = fs.statSync(f); return path.basename(f) + ':' + st.size + ':' + Math.round(st.mtimeMs) }).join('|');
    if (fs.existsSync(out) && SIG[name] === sig) { NSIG[name] = sig; skip++; continue }
    NSIG[name] = sig;
    try {
      // icon HUD góc dưới-phải trong game = _BG (thân súng tô tối) + _LINE (nét trắng + viền) chồng lên; thiếu _BG thì chỉ _LINE
      const bg = p.bg ? parseDTX(fs.readFileSync(p.bg)) : null, ln = parseDTX(fs.readFileSync(p.line));
      fs.writeFileSync(out, png(trim(bg ? compose(bg, ln) : ln))); made++;
    } catch (e) { bad++; delete idx[k]; delete NSIG[name]; console.log('Lỗi ' + p.code + ': ' + e.message) }
  }
  for (const [k, p] of Object.entries(pick)) if (p.alias && idx[p.alias] && !idx[k]) idx[k] = idx[p.alias];   // AK47_RedRifleBeast -> icon _FL
  // Gắn tay: mã gốc (skin) -> dùng icon của mã khác. Thêm dòng mới theo mẫu: 'ma_goc': 'ma_icon'
  const ALIAS = {
    'ak47-beast': 'ak47-beasta', 'ak47_beast': 'ak47-beasta',   // mọi skin AK47-Beast dùng icon AK47-BeastA
    'ak47_classicbeast': 'ak47-beasta',
    'awm_a_infernaldragon': 'awm-infernal_dragon',                // mã skin AWM_A_InfernalDragon_xxx                          // AK47-Classic Beast cũng dùng AK47-BeastA
  };
  for (const [k, v] of Object.entries(ALIAS)) if (idx[v] && !idx[k]) idx[k] = idx[v];
  for (const k of Object.keys(idx)) { const k2 = k.replace(/-/g, ''); if (!idx[k2]) idx[k2] = idx[k] }   // 9A-91 -> cũng tra được bằng 9a91
  fs.writeFileSync(path.join(OUT, 'index.js'), 'window.HUD_ICON=' + JSON.stringify(idx) + ';');
  fs.writeFileSync(SIGF, JSON.stringify(NSIG));
    console.log('[' + page + '] Thư mục: ' + dirs.join(', '));
  console.log('Icon HUD: tạo mới ' + made + ', giữ nguyên ' + skip + ', lỗi ' + bad + ' -> ' + page + '/HUD/ICON (' + Object.keys(idx).length + ' mã)');
}
run('skin');
run('weapon');
})();
