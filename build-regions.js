// Tạo weapon/regions.json từ các file trong thư mục "ITEMCFT WORLD" (ItemCN.csv, ItemVN.csv, ItemBR.csv, ItemWE.csv, ItemPH.csv ...).
// Chạy tự động trên Cloudflare cùng build-manifest.js. Muốn cập nhật: chỉ cần chép đè file CSV mới vào "ITEMCFT WORLD" rồi đẩy lên GitHub.
// BỔ SUNG: đọc thêm thư mục "BF005 WORLD" (BF005CN.lta, BF005VN.lta ...) để nhận diện CHÍNH XÁC theo mã hình:
//   mã cột B (sau BUYWEAPON_INFO_) = BigIconName hoặc StandardName trong BF005 -> WeaponIndex = _ItemIndexInBute trong ItemXX.csv -> tên khu vực.
// Tạo cả weapon/regions.json và weapon/regions.js (bản regions.js để trang chạy được khi mở file trực tiếp trên máy).
// Chạy thử trên máy (nếu có Node): node build-regions.js
const fs = require('fs'), path = require('path');

const SRC_DIR = path.join(__dirname, 'ITEMCFT WORLD');
const OUT = path.join(__dirname, 'weapon', 'regions.json');
const OUT_JS = path.join(__dirname, 'weapon', 'regions.js');
const BF_DIR = path.join(__dirname, 'BF005 WORLD');

// Đọc BF005XX.lta: trả về { "mã hình viết thường": [WeaponIndex, ...] } từ BigIconName và StandardName
// Tên trong BF005 (WeaponName): file CN viết bằng GBK, các file khác là chữ thường => thử UTF-8 trước, lỗi thì GBK
const decName = (s, gbk) => {
  const buf = Buffer.from(s, 'latin1');
  try { return new TextDecoder('utf-8', { fatal: true }).decode(buf).trim() } catch (e) {}
  try { return new TextDecoder(gbk ? 'gbk' : 'windows-1252').decode(buf).trim() } catch (e) { return '' }   // CN: GBK; khu vực khác (vd Brazil "Jéssica"): Windows-1252
};
function buildIcons(file, names, gbk) {
  const t = fs.readFileSync(file, 'latin1'), m = {};
  for (const b of t.split(/\n\s*\(Weapon\b/)) {
    const i = b.match(/\(WeaponIndex\s+(\d+)/);
    if (!i || i[1] === '0') continue;
    if (names && !names[i[1]]) { const wn = b.match(/\(WeaponName\s+"([^"]*)"/); const v = wn && decName(wn[1], gbk); if (v) names[i[1]] = v }
    for (const k of ['BigIconName', 'StandardName']) {
      const x = b.match(new RegExp('\\(' + k + '\\s+"([^"]*)"'));
      const v = x && x[1].trim().toLowerCase();
      if (!v) continue;
      const a = m[v] || (m[v] = []);
      if (!a.includes(i[1])) a.push(i[1]);
    }
  }
  return m;
}
// Hậu tố tên file -> tên cột khu vực trong Google Sheet. Thêm file mới (vd ItemRU.csv) chỉ cần thêm 1 dòng ở đây.
const REGION_OF = {
  CN: 'China', VN: 'Vietnam', BR: 'Brazil', WE: 'West', PH: 'Philippines',
  RU: 'Russia', ID: 'Indonesia', KR: 'South Korea', ES: 'Español', EU: 'Europe',
  SEA: 'SEA', JP: 'Japan', TW: 'Taiwan'
};

// Đọc CSV (có ngoặc kép, xuống dòng trong ô)
function parseCSV(text) {
  if (text.charCodeAt(0) === 0xfeff) text = text.slice(1);
  const rows = []; let row = [], f = '', q = false, i = 0; const n = text.length;
  while (i < n) {
    const c = text[i];
    if (q) {
      if (c === '"') { if (text[i + 1] === '"') { f += '"'; i += 2; continue } q = false; i++; continue }
      f += c; i++; continue;
    }
    if (c === '"') { q = true; i++; continue }
    if (c === ',') { row.push(f); f = ''; i++; continue }
    if (c === '\r') { i++; continue }
    if (c === '\n') { row.push(f); rows.push(row); row = []; f = ''; i++; continue }
    f += c; i++;
  }
  if (f !== '' || row.length) { row.push(f); rows.push(row) }
  return rows;
}

// Ngày ra mắt từ cột _REG_DATE: 20120530000000 / 20140206 / số ngày kiểu Excel (41438) -> số YYYYMMDD; không đọc được -> 0
function regDate(v) {
  v = String(v || '').trim();
  let m = v.match(/^(20[0-3]\d)(\d\d)(\d\d)/);
  if (m && +m[2] >= 1 && +m[2] <= 12 && +m[3] >= 1 && +m[3] <= 31) return +(m[1] + m[2] + m[3]);
  if (/^\d{5}(\.\d+)?$/.test(v)) { const d = new Date(Date.UTC(1899, 11, 30) + Math.floor(+v) * 864e5); const y = d.getUTCFullYear(); if (y >= 2005 && y <= 2035) return y * 10000 + (d.getUTCMonth() + 1) * 100 + d.getUTCDate(); }
  return 0;
}
const clean = s => String(s || '').replace(/^\s*\[[^\]]*\]\s*/, '').replace(/\s+/g, ' ').trim();

function buildRegion(file) {
  const rows = parseCSV(fs.readFileSync(file, 'utf8'));
  const h = rows[0].map(x => x.trim()), I = {};
  h.forEach((k, i) => I[k] = i);
  const need = ['_ITEM_TYPE', '_SHORT_NAME', '_NAME', '_ItemIndexInBute', '_ItemButeType', '_ITEM_ID'];
  for (const k of need) if (!(k in I)) throw new Error(path.basename(file) + ': thiếu cột ' + k);
  const byKey = new Map();   // key -> Map(name -> {n, id})
  const dates = {};          // key -> ngày ra mắt sớm nhất (YYYYMMDD)
  const codeMap = new Map(); // mã nội bộ -> Map(name -> {n, id})
  const fByKey = new Map(), fDates = {};   // skin (_ITEM_TYPE = F): key -> Map(name -> {n, id})
  for (let r = 1; r < rows.length; r++) {
    const v = rows[r];
    const ty = (v && v[I._ITEM_TYPE] || '').trim();
    // mã nội bộ (_NAME dạng mã, vd ScarLight_S_BaiHu_CFPLS23_NM) -> tên hiển thị; CHỈ lấy vũ khí (_ITEM_TYPE = W), không lấy skin (F)
    if (ty === 'W') {
      const cd = clean(v[I._NAME]).replace(/\s*\d+\s*(days?|ngày|dias?)$/i, '').trim();
      let sn = clean(v[I._SHORT_NAME]);
      if (/^[\w\-]+$/.test(cd) && /[_]/.test(cd) && sn && sn !== '-') {
        const c = cd.toLowerCase(), M = codeMap.get(c) || new Map(), id = +v[I._ITEM_ID] || 0;
        const e = M.get(sn) || { n: 0, id }; e.n++; e.id = Math.min(e.id, id); M.set(sn, e); codeMap.set(c, M);
      }
    }
    if (ty === 'F') {   // skin (vd C4_Season1_Classic, C4_retake): giữ riêng, chỉ dùng khi WeaponIndex trong BF005 không có món W nào (xem phần BF005 bên dưới)
      const fk = (v[I._ItemIndexInBute] || '').trim();
      let fn = clean(v[I._SHORT_NAME]);
      if (/^\d+$/.test(fk) && fk !== '0' && fn && fn !== '-') {
        const M = fByKey.get(fk) || new Map(), id = +v[I._ITEM_ID] || 0, e = M.get(fn) || { n: 0, id };
        e.n++; e.id = Math.min(e.id, id); M.set(fn, e); fByKey.set(fk, M);
        const dt = I._REG_DATE != null ? regDate(v[I._REG_DATE]) : 0;
        if (dt && (!fDates[fk] || dt < fDates[fk])) fDates[fk] = dt;
      }
    }
    if (ty !== 'W') continue;   // vũ khí (kể cả _ItemButeType = 0, vd Scar L-S-Tigre L. CFS Odin bên Brazil)
    const key = (v[I._ItemIndexInBute] || '').trim();
    if (!/^\d+$/.test(key) || key === '0') continue;
    let name = clean(v[I._SHORT_NAME]);
    if (!name || name === '-') name = clean(v[I._NAME]).replace(/\s+\d+\s*(days?|ngày)$/i, '');
    if (!name || name === '-') continue;
    const dt = I._REG_DATE != null ? regDate(v[I._REG_DATE]) : 0;
    if (dt && (!dates[key] || dt < dates[key])) dates[key] = dt;
    if (!byKey.has(key)) byKey.set(key, { m: new Map(), a: new Set() });
    const K = byKey.get(key), m = K.m, id = +v[I._ITEM_ID] || 0;
    const e = m.get(name) || { n: 0, id };
    e.n++; e.id = Math.min(e.id, id); m.set(name, e);
    // tên nội bộ (_NAME, thường là tiếng Anh, kể cả file CN) dùng làm tên phụ để nhận diện, không hiển thị
    const alt = clean(v[I._NAME]).replace(/\s*\d+\s*(days?|ngày|dias?)$/i, '').trim();
    if (alt && alt !== '-' && alt !== name) K.a.add(alt);
  }
  // mỗi key: danh sách tên, tên dùng nhiều nhất đứng đầu (hoà thì lấy món ra mắt sớm nhất)
  const out = {}, alias = {};
  for (const [k, K] of byKey) {
    out[k] = [...K.m.entries()].sort((a, b) => b[1].n - a[1].n || a[1].id - b[1].id).map(x => x[0]);
    const a = [...K.a].filter(x => !K.m.has(x));
    if (a.length) alias[k] = a;
  }
  const code = {};
  for (const [c, M] of codeMap) code[c] = [...M.entries()].sort((a, b) => b[1].n - a[1].n || a[1].id - b[1].id).map(x => x[0]);
  const fnames = {};
  for (const [k, M] of fByKey) fnames[k] = [...M.entries()].sort((a, b) => b[1].n - a[1].n || a[1].id - b[1].id).map(x => x[0]);
  return { names: out, alias, code, dates, fnames, fdates: fDates };
}

const FSKIN = {};   // khu vực -> tên skin (_ITEM_TYPE = F) theo WeaponIndex
const res = { built: new Date().toISOString(), regions: {}, alias: {}, icon: {}, code: {}, bfname: {}, date: {} };
if (fs.existsSync(SRC_DIR)) {
  for (const f of fs.readdirSync(SRC_DIR)) {
    const m = f.match(/^Item([A-Za-z]+)\.csv$/i);
    if (!m) continue;
    const code = m[1].toUpperCase(), region = REGION_OF[code];
    if (!region) { console.log('Bỏ qua ' + f + ' (chưa khai báo hậu tố ' + code + ' trong REGION_OF)'); continue }
    try {
      const b = buildRegion(path.join(SRC_DIR, f));
      res.regions[region] = b.names; res.alias[region] = b.alias; res.code[region] = b.code; res.date[region] = b.dates;
      FSKIN[region] = { names: b.fnames, dates: b.fdates };
      console.log(f + ' -> ' + region + ': ' + Object.keys(res.regions[region]).length + ' vũ khí');
    } catch (e) { console.log('Lỗi ' + f + ': ' + e.message) }
  }
} else console.log('Không thấy thư mục ITEMCFT WORLD');
// BF005: chỉ giữ những WeaponIndex có tên trong ItemXX.csv của cùng khu vực
if (fs.existsSync(BF_DIR)) {
  for (const f of fs.readdirSync(BF_DIR)) {
    const m = f.match(/^BF005([A-Za-z]+)\.lta$/i);
    if (!m) continue;
    const code = m[1].toUpperCase(), region = REGION_OF[code];
    if (!region || !res.regions[region]) { console.log('Bỏ qua ' + f + (region ? ' (chưa có Item' + code + '.csv)' : ' (chưa khai báo hậu tố ' + code + ')')); continue }
    try {
      const wn = {}, ic = buildIcons(path.join(BF_DIR, f), wn, code === 'CN'), out = {}, bn = {};
      for (const [k, v] of Object.entries(ic)) {
        let a = v.filter(x => res.regions[region][x]);
        if (!a.length && FSKIN[region]) {   // không có món W: dùng tên skin F cùng WeaponIndex (vd C4-再燃火线 = C4_Season1_Classic)
          const fs2 = FSKIN[region];
          a = v.filter(x => fs2.names[x]);
          a.forEach(x => { res.regions[region][x] = fs2.names[x]; if (fs2.dates[x] && !res.date[region][x]) res.date[region][x] = fs2.dates[x]; });
        }
        if (a.length) out[k] = a;
        else { const n = v.map(x => wn[x]).find(Boolean); if (n) bn[k] = n }   // mã có trong BF005 nhưng không có món trong ItemXX.csv (vd DualAxe) => dùng WeaponName của BF005
      }
      res.icon[region] = out; res.bfname[region] = bn;
      console.log(f + ' -> ' + region + ': ' + Object.keys(out).length + ' mã hình');
    } catch (e) { console.log('Lỗi ' + f + ': ' + e.message) }
  }
} else console.log('Không thấy thư mục BF005 WORLD (bỏ qua, vẫn nhận diện theo tên như cũ)');
// Không có file CSV nào (vd thư mục chưa được đẩy lên GitHub) => giữ nguyên regions.json cũ, không ghi đè bằng dữ liệu rỗng
if (!Object.keys(res.regions).length) console.log('Không có dữ liệu khu vực mới, giữ nguyên weapon/regions.json');
else if (fs.existsSync(path.dirname(OUT))) {
  const j = JSON.stringify(res);
  fs.writeFileSync(OUT, j);
  fs.writeFileSync(OUT_JS, 'window.REGIONS_DATA=' + j + ';');
}

// ===== SỐ ĐẠN CHO HUD (trang Skin): BF005 -> weapon/ammo.js =====
// Mỗi mã hình (BigIconName / StandardName, viết thường) -> [đạn mỗi băng (AmmoPerMagazine), tổng đạn dự trữ (MaxAmmo), phím đặc biệt (SpecialKeyIconName Key_N -> N, 0 = không có)]
// Ưu tiên khu vực theo thứ tự China, Vietnam, West, Brazil, Philippines (khu vực sau chỉ bổ sung mã còn thiếu).
try {
  if (fs.existsSync(BF_DIR)) {
    const ORDER = ['CN', 'VN', 'WE', 'BR', 'PH'], ammo = {};
    const files = fs.readdirSync(BF_DIR).filter(f => /^BF005[A-Za-z]+\.lta$/i.test(f))
      .sort((a, b) => { const x = ORDER.indexOf(a.slice(5, -4).toUpperCase()), y = ORDER.indexOf(b.slice(5, -4).toUpperCase()); return (x < 0 ? 99 : x) - (y < 0 ? 99 : y) });
    for (const f of files) {
      const t = fs.readFileSync(path.join(BF_DIR, f), 'latin1');
      for (const b of t.split(/\n\s*\(Weapon\b/)) {
        const mag = b.match(/\(AmmoPerMagazine\s+(-?\d+)/), max = b.match(/\(MaxAmmo\s+(-?\d+)/);
        if (!mag || !max) continue;
        const key = b.match(/\(SpecialKeyIconName\s+"[^"]*Key_(\d+)\.dtx"/i);
        const v = [+mag[1], +max[1], key ? +key[1] : 0];
        for (const k of ['BigIconName', 'StandardName']) {
          const x = b.match(new RegExp('\\(' + k + '\\s+"([^"]*)"'));
          const c = x && x[1].trim().toLowerCase();
          if (c && !ammo[c]) ammo[c] = v;
        }
      }
    }
    if (Object.keys(ammo).length && fs.existsSync(path.join(__dirname, 'weapon'))) {
      fs.writeFileSync(path.join(__dirname, 'weapon', 'ammo.js'), 'window.AMMO_DATA=' + JSON.stringify(ammo) + ';');
      console.log('weapon/ammo.js: ' + Object.keys(ammo).length + ' mã có số đạn');
    }
  }
} catch (e) { console.log('Lỗi tạo ammo.js: ' + e.message) }


// Dải AMMO theo chế độ bắn + súng có thanh charge (BF005) -> weapon/hudattr.js
try { require('./build-hudattr.js') } catch (e) { console.log('build-hudattr: ' + e.message) }

// BẢN NHÁP: tên skin 5 khu vực từ VVIPSkinWeaponShift.nut (VVIP WORLD) -> skin/vvipname.js
try { require('./build-vvipname.js') } catch (e) { console.log('build-vvipname: ' + e.message) }
try { require('./build-hud.js') } catch (e) { console.log('build-hud: ' + e.message) }   // DTX trong skin|weapon/HUD/AMMOICON_* -> HUD/ICON/*.png
